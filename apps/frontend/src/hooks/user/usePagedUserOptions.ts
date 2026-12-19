import { useCallback, useRef, useState } from 'react';

type Page<T> = { users: T[]; totalCount: number };

const mergeById = <T extends { id: number }>(users: T[]) =>
  Array.from(new Map(users.map((user) => [user.id, user])).values());

export function usePagedUserOptions<T extends { id: number }>(
  fetchPage: (
    searchText: string | undefined,
    offset: number
  ) => Promise<Page<T>>,
  pinnedUsers: T[] = []
) {
  const [users, setUsers] = useState<T[]>(pinnedUsers);
  const [totalCount, setTotalCount] = useState(0);
  const [fetchedCount, setFetchedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const fetchPageRef = useRef(fetchPage);
  const pinnedUsersRef = useRef(pinnedUsers);
  const searchTextRef = useRef<string | undefined>(undefined);
  const fetchedCountRef = useRef(0);
  fetchPageRef.current = fetchPage;
  pinnedUsersRef.current = pinnedUsers;

  const loadPage = useCallback(async (append: boolean, searchText?: string) => {
    if (!append) {
      searchTextRef.current = searchText;
      fetchedCountRef.current = 0;
    }

    setLoading(true);
    try {
      const page = await fetchPageRef.current(
        searchTextRef.current,
        fetchedCountRef.current
      );
      fetchedCountRef.current += page.users.length;
      setFetchedCount(fetchedCountRef.current);
      setTotalCount(page.totalCount);
      setUsers((previous) =>
        mergeById([
          ...(append ? previous : pinnedUsersRef.current),
          ...page.users,
        ])
      );

      return page;
    } finally {
      setLoading(false);
    }
  }, []);

  const load = useCallback(
    (searchText?: string) => loadPage(false, searchText),
    [loadPage]
  );
  const loadMore = useCallback(() => loadPage(true), [loadPage]);

  return {
    users,
    loading,
    load,
    loadMore,
    hasMore: fetchedCount < totalCount,
  };
}
