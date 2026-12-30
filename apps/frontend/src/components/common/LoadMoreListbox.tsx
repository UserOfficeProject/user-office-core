import React, { createContext, forwardRef, useContext } from 'react';

import LoadMoreLink from './LoadMoreLink';

export const LISTBOX_MAX_HEIGHT = 240;

export const LoadMoreContext = createContext({
  canLoadMore: false,
  isLoadingMore: false,
  onLoadMore: () => {},
});

// Renders the "Load more" link as the last row inside the scrollable list,
// so it only comes into view once the user reaches the end.
export const ListboxWithLoadMore = forwardRef<
  HTMLUListElement,
  React.HTMLAttributes<HTMLElement>
>(function ListboxWithLoadMore({ children, ...listboxProps }, ref) {
  const { canLoadMore, isLoadingMore, onLoadMore } =
    useContext(LoadMoreContext);

  return (
    <ul {...listboxProps} ref={ref}>
      {children}
      {canLoadMore && (
        <li role="presentation" style={{ listStyle: 'none' }}>
          <LoadMoreLink
            onClick={onLoadMore}
            loading={isLoadingMore}
            data-cy="load-more-users"
          />
        </li>
      )}
    </ul>
  );
});
