import { describe, expect, it } from 'vitest';
import {
  formatVocabList,
  parseSourceKanjiCsv,
  parseSourceVocabCsv,
  parseVocabList,
} from './jlpt-lists';

const csv = (rows: string[]) => ['Kanji,Reading', ...rows].join('\r\n');

describe('parseSourceVocabCsv', () => {
  it('reads plain rows and strips CRLF', () => {
    expect(parseSourceVocabCsv(csv(['会う,あう', '青,あお']))).toEqual([
      { form: '会う', reading: 'あう', note: '' },
      { form: '青', reading: 'あお', note: '' },
    ]);
  });

  it('splits several readings or forms in one cell', () => {
    expect(parseSourceVocabCsv(csv(['十,じゅう とお', '見る 観る,みる']))).toEqual([
      { form: '十', reading: 'じゅう', note: '' },
      { form: '十', reading: 'とお', note: '' },
      { form: '見る', reading: 'みる', note: '' },
      { form: '観る', reading: 'みる', note: '' },
    ]);
  });

  it('keeps notes out of the reading; kana words read as themselves', () => {
    expect(parseSourceVocabCsv(csv(['うん,（感）', 'しまう,（終わる）']))).toEqual([
      { form: 'うん', reading: 'うん', note: '（感）' },
      { form: 'しまう', reading: 'しまう', note: '（終わる）' },
    ]);
  });

  it('leaves the reading empty when the cell is not kana and the form has kanji', () => {
    expect(parseSourceVocabCsv(csv(['賛成,Uӣ[い']))).toEqual([
      { form: '賛成', reading: '', note: 'Uӣ[い' },
    ]);
  });

  it('drops exact duplicates', () => {
    expect(parseSourceVocabCsv(csv(['あの,あの', 'あの,あの']))).toHaveLength(1);
  });
});

describe('parseSourceKanjiCsv', () => {
  it('reads one kanji per row', () => {
    expect(parseSourceKanjiCsv('Kanji\r\n日\r\n一\r\n')).toEqual(['日', '一']);
  });

  it('rejects rows that are not a single character', () => {
    expect(() => parseSourceKanjiCsv('Kanji\n日本\n')).toThrow(/one character/);
  });
});

describe('content/lists round trip', () => {
  it('formats and parses back the same rows, ignoring comment lines', () => {
    const rows = [
      { form: '十', reading: 'じゅう', note: '' },
      { form: '賛成', reading: '', note: 'Uӣ[い' },
    ];
    expect(parseVocabList(formatVocabList('# header', rows))).toEqual(rows);
  });
});
