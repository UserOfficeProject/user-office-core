import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import React from 'react';

type LoadMoreLinkProps = {
  onClick: () => void;
  loading?: boolean;
  'data-cy'?: string;
};

function LoadMoreLink({
  onClick,
  loading = false,
  'data-cy': dataCy = 'load-more',
}: LoadMoreLinkProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 1,
        py: 1,
      }}
    >
      {loading ? (
        <>
          <CircularProgress size={14} />
          <Typography variant="body2" color="text.secondary">
            Loading...
          </Typography>
        </>
      ) : (
        <Link
          component="button"
          type="button"
          variant="body2"
          underline="hover"
          // keeps the input focused so a dropdown list stays open
          onMouseDown={(event: React.MouseEvent) => event.preventDefault()}
          onClick={onClick}
          data-cy={dataCy}
        >
          Load more
        </Link>
      )}
    </Box>
  );
}

export default LoadMoreLink;
