import MenuBookIcon from '@mui/icons-material/MenuBook';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import parse from 'html-react-parser';
import React, { useContext } from 'react';

import UOLoader from 'components/common/UOLoader';
import { UserContext } from 'context/UserContextProvider';
import { PageName, Fap } from 'generated/sdk';
import { useGetPageContents } from 'hooks/admin/useGetPageContent';
import { StyledContainer } from 'styles/StyledComponents';

type GradeGuidePageProps = {
  fap?: Fap;
};

const GradeGuidePage = ({ fap }: GradeGuidePageProps) => {
  const { currentRoleId } = useContext(UserContext);
  const [loadingPage, pageContent] = useGetPageContents(
    PageName.GRADEGUIDEPAGE,
    currentRoleId
  );

  const noContents = (
    <Stack
      sx={{
        alignItems: 'center',
      }}
    >
      <MenuBookIcon
        sx={(theme) => ({
          width: '100px',
          height: '100px',
          color: theme.palette.grey[300],
          margin: '20px 200px',
        })}
      />
      <Typography>No guide has been added yet</Typography>
    </Stack>
  );

  if (loadingPage) {
    return (
      <Box
        sx={{
          textAlign: 'center',
        }}
      >
        <UOLoader />
      </Box>
    );
  }

  const content = fap?.customGradeGuide
    ? fap?.gradeGuide
      ? parse(fap.gradeGuide)
      : noContents
    : pageContent
      ? parse(Array.isArray(pageContent) ? '' : pageContent)
      : noContents;

  return <StyledContainer>{content}</StyledContainer>;
};

export default GradeGuidePage;
