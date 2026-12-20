# Chạy 24/7 trên máy ảo Azure (M6c)

> Quyết định: ADR 011 (architecture.md), rủi ro R15/R18, specs S11 – Long chốt 2026-12-20.
> Mục tiêu: Mac tắt vẫn học được (web trên điện thoại + bot Telegram), dữ liệu nằm trên **một máy ảo riêng** của Long.

Sơ đồ: điện thoại / Mac → `https://<tên>.<vùng>.cloudapp.azure.com` → **Caddy** (HTTPS, chứng chỉ Let's Encrypt miễn phí) → app ở `127.0.0.1:3000` (chỉ Caddy gọi được) → `data/user.db`, `data/content.db` trên ổ đĩa máy ảo.

Mọi file cài đặt ở `deploy/`. Lệnh trên máy ảo là bash/Ubuntu; lệnh trên Mac là zsh.

---

## 0. Kích hoạt Azure for Students

1. GitHub → Settings → Billing and licensing → Education benefits → link **Student Developer Pack** → tìm **Microsoft Azure** → kích hoạt (đăng nhập bằng email trường; thường **không** cần thẻ).
2. Vào <https://portal.azure.com>, kiểm tra subscription **Azure for Students** và số credit còn lại (Cost Management). Gói sinh viên GitHub của Long hết hạn 26/02/2028; credit Azure có hạn riêng – xem trong portal.

## 1. Tạo máy ảo

Portal → **Virtual machines** → **Create** → **Azure virtual machine**:

| Mục | Chọn |
|---|---|
| Subscription | Azure for Students |
| Resource group | tạo mới `nihongo` |
| Virtual machine name | `nihongo-vm` |
| Region | **Japan East** (hoặc Southeast Asia – gần Việt Nam) |
| Image | **Ubuntu Server 24.04 LTS** (x64) |
| Size | **Standard_B1s** (1 vCPU, 1 GB) – loại ghi *free services eligible*; có **B2ats v2** (2 GB) miễn phí thì chọn loại đó |
| Authentication | **SSH public key**, username `long`, *Generate new key pair* → tải file `.pem` về |
| Inbound ports | SSH (22) |
| Disk | Standard SSD, mặc định (ổ đĩa Azure đã mã hóa sẵn khi lưu) |

**Review + create** → **Create** → **Download private key**. Trên Mac:

```bash
mkdir -p ~/.ssh && mv ~/Downloads/nihongo-vm_key.pem ~/.ssh/ && chmod 600 ~/.ssh/nihongo-vm_key.pem
```

## 2. Tên miền miễn phí

Máy ảo → **Overview** → **DNS name: Not configured** → điền label, vd. `longjp` → **Save**.
Tên miền: `longjp.japaneast.cloudapp.azure.com` (dưới đây gọi là `<domain>`).

## 3. Mở cổng web

Máy ảo → **Networking** → **Add inbound port rule** hai lần: cổng **80** (để lấy chứng chỉ) và **443** (HTTPS), Protocol TCP, Allow.
Nên sửa luật SSH (22): Source = **My IP address** để chỉ máy Long vào được. **Không** mở cổng 3000.

## 4. Vào máy ảo, lấy code

```bash
ssh -i ~/.ssh/nihongo-vm_key.pem long@<domain>
```

Repo là private → tạo **deploy key** chỉ đọc (trên máy ảo):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N "" -C nihongo-vm
cat ~/.ssh/github_deploy.pub     # copy dòng này
```

GitHub → repo `LongJP` → **Settings → Deploy keys → Add deploy key** → dán, **không** tick "Allow write access". Rồi:

```bash
cat >> ~/.ssh/config <<'CFG'
Host github.com
  IdentityFile ~/.ssh/github_deploy
CFG
git clone git@github.com:dongoclong/LongJP.git ~/nihongo
cd ~/nihongo
```

## 5. Tạo `.env` trên máy ảo

```bash
cp .env.example .env && chmod 600 .env && nano .env
```

| Biến | Giá trị |
|---|---|
| `HOST` | `127.0.0.1` (giữ nguyên – chỉ Caddy gọi app) |
| `PUBLIC_URL` | `https://<domain>` |
| `ACCESS_PIN` | **≥ 8 ký tự**, có cả chữ và số (app từ chối PIN ngắn hơn – R18) |
| `BACKUP_DIR` | `./backups` |
| `TELEGRAM_ENABLED`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_CHAT_ID` | như trên Mac nếu chuyển bot lên đây – **và** đặt `TELEGRAM_ENABLED=false` trong `.env` trên Mac (R15: chỉ một nơi chạy bot) |
| `AI_ENABLED`, `ANTHROPIC_API_KEY` | tùy chọn, như trên Mac |

## 6. Chép `content.db` từ Mac

`content.db` (~145 MB) build trên Mac (`pnpm content:build`), không build trên máy ảo (máy 1 GB không đủ). Trên **Mac**:

```bash
ssh -i ~/.ssh/nihongo-vm_key.pem long@<domain> 'mkdir -p ~/nihongo/data'
scp -i ~/.ssh/nihongo-vm_key.pem data/content.db long@<domain>:~/nihongo/data/
```

Đã học trên Mac và muốn mang tiến độ lên: tắt app trên Mac rồi chép thêm `data/user.db` cùng cách (một lần, trước bước 7).

## 7. Cài đặt (một lần)

Trên máy ảo:

```bash
cd ~/nihongo
bash deploy/setup-ubuntu.sh <domain>
```

Script cài Node 24 + pnpm, công cụ build cho `better-sqlite3`, 2 GB swap, Caddy, service `nihongo` (tự chạy lại khi lỗi hoặc khởi động máy), backup hằng ngày 10:30 giờ VN (giữ 30 ngày), tường lửa chỉ mở 22/80/443. Chạy lại script không sao.

## 8. Kiểm tra

- Điện thoại (4G, không cùng Wi-Fi) mở `https://<domain>` → màn **Nhập mã PIN** → vào được → Hôm nay.
- Trên máy ảo: `systemctl status nihongo` (active), `journalctl -u nihongo -f` (log), `systemctl list-timers nihongo-backup.timer`.
- Bot: nhắn `/today` cho bot khi Mac **tắt**.

Lỗi thường gặp:

| Hiện tượng | Xử lý |
|---|---|
| Trình duyệt báo không an toàn / Caddy không lấy được chứng chỉ | Chưa mở cổng 80/443 (bước 3) hoặc sai `<domain>`: `sudo journalctl -u caddy -n 50` |
| `502 Bad Gateway` | App chưa chạy: `journalctl -u nihongo -n 50` (thường thiếu `content.db` hoặc `.env` sai) |
| App không khởi động, log có `ACCESS_PIN needs at least 8` | PIN quá ngắn trong `.env` |
| Bot báo `409 Conflict` | Bot đang chạy cả trên Mac – đặt `TELEGRAM_ENABLED=false` trên Mac |

## Cập nhật khi có code mới

Sau khi merge PR vào `main`, trên máy ảo:

```bash
cd ~/nihongo && bash deploy/update.sh
```

Nội dung đổi (`content/` → `pnpm content:build` trên Mac): chép lại `content.db` như bước 6 rồi `sudo systemctl restart nihongo` trên máy ảo.

## Backup về Mac

Backup hằng ngày nằm trên máy ảo (`~/nihongo/backups/`). Kéo về Mac định kỳ (vd. mỗi tuần) để không mất khi máy ảo hỏng hoặc hết credit:

```bash
mkdir -p ~/nihongo-backup
scp -i ~/.ssh/nihongo-vm_key.pem 'long@<domain>:~/nihongo/backups/user-*.db' ~/nihongo-backup/
```

Khôi phục: trên máy ảo `sudo systemctl stop nihongo` → chép file backup thành `~/nihongo/data/user.db` → `sudo systemctl start nihongo`.

## Hết credit / chuyển máy

Theo dõi credit ở Cost Management. Trước khi hết: tạo máy mới (Azure trả phí, Oracle Always Free…) theo các bước trên, chép `user.db` mới nhất + `content.db`, đổi DNS/`PUBLIC_URL`, rồi xóa resource group `nihongo` cũ (xóa luôn máy ảo, ổ đĩa, IP – không còn bị tính tiền).

## Bảo mật (R18)

- Chỉ HTTPS; cookie phiên chỉ gửi qua HTTPS; PIN ≥ 8 ký tự, sai 5 lần khóa 1 phút.
- SSH chỉ bằng key, nên giới hạn IP; Ubuntu tự cài bản vá bảo mật (unattended-upgrades) – thỉnh thoảng `sudo apt upgrade` rồi `sudo reboot`.
- Không ai khác có tài khoản trên máy ảo. Dữ liệu Mining/real-talk vẫn không gửi AI, Telegram, log (S11).
