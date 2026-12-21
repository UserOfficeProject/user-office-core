import RestartAltIcon from '@mui/icons-material/RestartAlt';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import CodeMirror from '@uiw/react-codemirror';
import React, { useEffect, useState } from 'react';

import { pugLanguage } from 'components/common/codeMirrorPug';
import CopyToClipboard from 'components/common/CopyToClipboard';
import { EmailTemplateFragment } from 'generated/sdk';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';

import EmailTemplatePreview from './EmailTemplatePreview';

type EmailTemplatePreviewProps = {
  close: (emailTemplateAdded: EmailTemplateFragment | null) => void;
  emailTemplateId?: number;
  emaiilTemplateName: string;
  emailTemaplateDescription: string;
  emailTemplateVersionNumber: number;
};

type EmailTemplateVersion = {
  createdTimeStamp: string;
  body: string;
  subject: string;
  templateId: number;
  templateType: string;
  templateVersionId: number | null;
  versionNumber: number;
};

const EmailTemplateVersionViewer = ({
  close,
  emailTemplateId,
  emaiilTemplateName,
  emailTemaplateDescription,
  emailTemplateVersionNumber,
}: EmailTemplatePreviewProps) => {
  const { api } = useDataApiWithFeedback();
  const [emailTemplatesVersion, setEmailTemplatesVersion] =
    useState<EmailTemplateVersion>();
  useEffect(() => {
    let unmounted = false;
    api()
      .getTemplateVersion({
        templateId: emailTemplateId ?? -1,
        versionNumber: emailTemplateVersionNumber,
        templateType: 'EMAIL',
      })
      .then((data) => {
        if (unmounted) {
          return;
        }

        if (data.templateVersion) {
          const template = JSON.parse(data.templateVersion.template ?? '');

          setEmailTemplatesVersion({
            createdTimeStamp: data.templateVersion.createdTimeStamp,
            templateId: data.templateVersion.templateId,
            templateType: data.templateVersion.templateType,
            templateVersionId: data.templateVersion.templateVersionId,
            versionNumber: data.templateVersion.versionNumber,
            body: template.body,
            subject: template.subject,
          });
        }
      });

    return () => {
      // used to avoid unmounted component state update error
      unmounted = true;
    };
  }, [api, emailTemplateId, emailTemplateVersionNumber]);

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Box
          sx={{
            marginTop: '30px',
            border: '1px solid rgba(0, 0, 0, 0.3)',
            overflow: 'auto',
          }}
        >
          <EmailTemplatePreview
            emailTemplateId={emailTemplatesVersion?.templateId}
            subject={emailTemplatesVersion?.subject ?? ''}
            body={emailTemplatesVersion?.body ?? ''}
            useTemplateFile={false}
          />
        </Box>
        <Box
          sx={{
            width: '30px',
            height: '30px',
          }}
        />
        <Box sx={{ borderLeft: '100px', alignSelf: 'flex-end' }}>
          <Typography>
            <CopyToClipboard
              text={emailTemplatesVersion?.body ?? ''}
              successMessage={`Copied to clipboard`}
              position="left"
            >
              {''}
            </CopyToClipboard>
            <br /> <small>Copy body to Clipboard</small>
          </Typography>
        </Box>

        <Box
          sx={{
            border: '1px solid rgba(0, 0, 0, 0.3)',
          }}
        >
          <Typography>
            <small>Subject: {emailTemplatesVersion?.subject ?? ''}</small>
          </Typography>
          <CodeMirror
            data-cy="email-template-version-code"
            value={emailTemplatesVersion?.body ?? ''}
            maxHeight="45vh"
            extensions={[pugLanguage]}
            editable={false}
            readOnly={true}
          />
        </Box>
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'right',
          justifyContent: 'flex-end',
          marginTop: 2,
        }}
      >
        <Button
          variant="outlined"
          data-cy="reinstate-version-button"
          size="small"
          onClick={async (): Promise<void> => {
            const { updateEmailTemplate } = await api({
              toastSuccessMessage: 'Template version successfully reinstated',
            }).updateEmailTemplate({
              id: emailTemplateId ?? -1,
              name: emaiilTemplateName,
              description: emailTemaplateDescription,
              useTemplateFile: false,
              subject: emailTemplatesVersion?.subject,
              body: emailTemplatesVersion?.body,
            });
            close(updateEmailTemplate);
          }}
          startIcon={<RestartAltIcon />}
        >
          Reinstate Version
        </Button>
      </Box>
    </>
  );
};

export default EmailTemplateVersionViewer;
