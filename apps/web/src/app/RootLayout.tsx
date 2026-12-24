import { Outlet, ScrollRestoration, useNavigation } from 'react-router';

/** Around every route: scroll position per history entry, and a thin bar when a page is slow to load. */
export function RootLayout() {
  const loading = useNavigation().state === 'loading';
  return (
    <>
      {loading && <div className="nav-progress" aria-hidden="true" />}
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
