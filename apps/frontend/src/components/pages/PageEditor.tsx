import { t } from 'i18next';
import React, { useContext } from 'react';
import { useSearchParams } from 'react-router-dom';

import SimpleTabs from 'components/common/SimpleTabs';
import { UserContext } from 'context/UserContextProvider';
import { PageName, UserRole } from 'generated/sdk';
import { FALLBACK_ROLE_FOR_PAGE_CONTENT } from 'hooks/admin/useGetPageContent';
import { useTechniqueProposalAccess } from 'hooks/common/useTechniqueProposalAccess';
import { useRolesData } from 'hooks/user/useRolesData';
import { StyledContainer, StyledPaper } from 'styles/StyledComponents';

import PageInputBox from './PageInputBox';
import RoleFilter from './RoleFilter';

export default function PageEditor() {
  const isTechniqueProposalsEnabled = useTechniqueProposalAccess([
    UserRole.USER_OFFICER,
  ]);
  const [searchParams] = useSearchParams();
  const roleIdQueryParam = searchParams.get('roles');
  const { roles, currentRoleId } = useContext(UserContext);
  const isBaseUserOfficer = roles.some(
    (r) =>
      r.id == currentRoleId && r.shortCode == 'user_officer' && r.isRootRole
  );
  const currentRoleTags = roles
    .find((r) => currentRoleId === r.id)!
    .tags?.map((t) => t.id);
  const { rolesData, loading } = useRolesData(currentRoleTags);

  const [roleIds, setRoleIds] = React.useState<number[]>(
    roleIdQueryParam
      ? roleIdQueryParam
          .split(',')
          .map(Number)
          .filter((id) => !isNaN(id))
      : [isBaseUserOfficer ? FALLBACK_ROLE_FOR_PAGE_CONTENT : currentRoleId]
  );

  const [isDirty, setIsDirty] = React.useState<boolean>(false);

  return (
    <StyledContainer maxWidth={false}>
      <StyledPaper>
        <SimpleTabs
          tabNames={[
            'User',
            'Reviewer',
            'Help',
            'Privacy',
            'Cookie',
            'Footer',
            'Login',
            'Grade guide',
            ...(isTechniqueProposalsEnabled
              ? [`${t('Technique Proposals')}`]
              : []),
          ]}
        >
          <PageInputBox
            pageName={PageName.HOMEPAGE}
            heading={'Set user homepage'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          <PageInputBox
            pageName={PageName.REVIEWPAGE}
            heading={'Set reviewer homepage'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          <PageInputBox
            pageName={PageName.HELPPAGE}
            heading={'Set help page'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          <PageInputBox
            pageName={PageName.PRIVACYPAGE}
            heading={'Set privacy agreement'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          <PageInputBox
            pageName={PageName.COOKIEPAGE}
            heading={'Set cookie policy'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          <PageInputBox
            pageName={PageName.FOOTERCONTENT}
            heading={'Set footer content'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          <PageInputBox
            pageName={PageName.LOGINHELPPAGE}
            heading={'Set login help page'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          <PageInputBox
            pageName={PageName.GRADEGUIDEPAGE}
            heading={'Set grade guide page'}
            roleIds={roleIds}
            setIsDirty={setIsDirty}
          />
          {isTechniqueProposalsEnabled && (
            <PageInputBox
              pageName={PageName.TECHNIQUEPROPOSALMANAGEMENTPAGE}
              heading={`Set ${t('technique proposals')} management page notice`}
              roleIds={roleIds}
              setIsDirty={setIsDirty}
            />
          )}
        </SimpleTabs>
        <RoleFilter
          roleIds={roleIds}
          roles={rolesData ?? undefined}
          isLoading={loading}
          userIsBaseOfficer={isBaseUserOfficer}
          isDirty={isDirty}
          onChange={(roleIds) => {
            setRoleIds(roleIds);
          }}
        />
      </StyledPaper>
    </StyledContainer>
  );
}
