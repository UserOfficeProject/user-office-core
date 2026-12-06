import { faker } from '@faker-js/faker';
import {
  FeatureId,
  FeatureUpdateAction,
} from '@user-office-software-libs/shared-types';

import featureFlags from '../support/featureFlags';
import initialDBData from '../support/initialDBData';
import { getE2EApi } from '../support/utils';

/*
 * Tests relating to the InviteUser component that is
 * currently used when adding co-proposers.
 */
context('Invites tests', () => {
  describe('Creating invites', () => {
    beforeEach(() => {
      cy.resetDB();
      cy.getAndStoreFeaturesEnabled();

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
    });

    it('Should show a compact co-proposer table with the add button above it', () => {
      cy.get('[data-cy="co-proposers"]').within(() => {
        cy.get('input[type="search"]').should('not.exist');
        cy.get('[aria-label="Search"]').should('not.exist');
        cy.get('tbody tr').should('have.length', 1);
        cy.get('[data-cy="add-participant-button"]')
          .should('be.visible')
          .and('have.text', 'Add co-proposer')
          .then(($button) => {
            cy.get('table').then(($table) => {
              expect($button[0].getBoundingClientRect().bottom).to.be.at.most(
                $table[0].getBoundingClientRect().top
              );
            });
          });
      });
      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="participant-selector"]').should(
        'contain.text',
        'Add co-proposers'
      );
      cy.get(
        '[data-cy="invite-user-autocomplete"] .MuiOutlinedInput-root'
      ).then(($input) => {
        const inputBounds = $input[0].getBoundingClientRect();
        cy.get('[data-cy="invite-user-submit-button"]').then(($button) => {
          const buttonBounds = $button[0].getBoundingClientRect();
          expect(buttonBounds.top).to.be.closeTo(inputBounds.top, 1);
          expect(buttonBounds.height).to.be.closeTo(inputBounds.height, 1);
        });
      });
    });

    it('Should show search guidance matching the enabled search mode', () => {
      const emailSearchOnly = featureFlags
        .getEnabledFeatures()
        .get(FeatureId.EMAIL_SEARCH);

      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"] label').should(
        'have.text',
        emailSearchOnly
          ? 'Search by email address'
          : 'Search by name or email address'
      );
      cy.get('[data-cy="invite-user-autocomplete"]').should(
        'contain.text',
        emailSearchOnly
          ? 'Search users by email address: ex. john@gmail.com'
          : 'Search users by name or email address: ex. John or john@gmail.com'
      );
    });

    it('Should be able to delete invite', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      const email = 'john@example.com';

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(`Invite ${email} via email`).should('exist');
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');

      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('[data-cy="invites-chips"]').should(
        'contain.text',
        'john@example.com'
      );
      cy.get('[data-testid="CancelIcon"]').click();
      cy.get('[data-cy="invites-chips"]').should('not.exist');
    });

    it('Should be able to see invite at the review window', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      const email = 'john@example.com';

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(`Invite ${email} via email`).should('exist');
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');

      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('#title-input').type(faker.lorem.words(2));
      cy.get('#abstract-input').type(faker.lorem.words(3));
      cy.get('[data-cy="save-and-continue-button"]').click();
      // Invitees are listed in the row for the role they were invited to, with
      // an "(invited)" marker after the email.
      cy.get('[data-cy="questionary-details-view"]')
        .contains('tr', 'Co-Proposers')
        .should('contain.text', `${email} (invited)`);
    });

    it('Should be able to invite user by email', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      const email = 'john@example.com';

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(`Invite ${email} via email`).should('exist');
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');

      cy.get('[data-cy="invite-user-autocomplete"] input').should('be.empty');

      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('.MuiChip-label').should('have.text', email);
    });

    it('clears the search after clicking an email invite', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      const email = 'jane@example.com';
      const secondEmail = 'sam@example.com';

      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"] input').type(email);
      cy.contains(`Invite ${email} via email`).click();
      cy.get('[data-cy="invite-user-autocomplete"] input').should('be.empty');
      cy.get('[data-cy="invite-user-autocomplete"] .MuiChip-label').should(
        'contain.text',
        email
      );

      cy.get('[data-cy="invite-user-autocomplete"] input').type(secondEmail);
      cy.contains(`Invite ${secondEmail} via email`).click();
      cy.get('[data-cy="invite-user-autocomplete"] input').should('be.empty');
      cy.get('[data-cy="invite-user-autocomplete"] .MuiChip-label').should(
        'have.length',
        2
      );
    });

    it('Should be able to add user by knowing exact email', function () {
      const lastName = initialDBData.users.user2.lastName;
      const email = initialDBData.users.user2.email;

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]').contains(lastName).click();
      cy.get('[data-cy="invite-user-submit-button"]')
        .should('be.enabled')
        .click();

      cy.get('[data-cy="co-proposers"]').contains(lastName);
      cy.get('[data-cy="co-proposers"] tbody tr').should('have.length', 1);
      cy.get('[data-cy="invites-chips"]').should('not.exist');
    });

    it('Should not be able to invite email already invited on proposal', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      const email = faker.internet.email();

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(`Invite ${email} via email`).should('exist');
      cy.get('[data-cy="invite-user-autocomplete"] input').type('{enter}');

      cy.get('[data-cy="invite-user-submit-button"]').click();

      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"]').type(email);

      cy.contains(`${email} has already been invited`).should('exist');
      cy.get('[data-cy="invite-user-autocomplete"] input').type('{enter}');
      cy.contains(`${email} has already been invited`).should('exist');

      cy.get('[data-cy="invite-user-autocomplete"] input').should(
        'have.value',
        `${email}`
      );
      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiChip-label')
        .should('have.length', 0);
    });

    it('Should not be able to invite email already invited in modal', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      const email = faker.internet.email();

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(`Invite ${email} via email`).should('exist');
      cy.get('[data-cy="invite-user-autocomplete"] input').type('{enter}');

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(`${email} has already been invited`).should('exist');

      cy.get('[data-cy="invite-user-autocomplete"] input').type('{enter}');
      cy.contains(`${email} has already been invited`).should('exist');

      cy.get('[data-cy="invite-user-autocomplete"] input').should(
        'have.value',
        `${email}`
      );
      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiChip-label')
        .should('have.length', 1);
    });

    it('Should not be able to invite an email that belongs to a user', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      /*
       * When pressing enter quickly after typing an email, it should not invite
       * the user while it is still searching for the user in the background.
       */

      const email = initialDBData.users.user2.email;

      cy.get('[data-cy=add-participant-button]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(`${email}{enter}`);

      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiChip-label')
        .should('not.exist');
    });

    it('Should not be able to invite the email of the current user', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      const currentUserEmail = initialDBData.users.user1.email;

      cy.get('[data-cy=add-participant-button]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(
        `${currentUserEmail}`
      );
      cy.contains('Loading...').should('not.exist');
      cy.contains(`${currentUserEmail} has already been invited`).should(
        'exist'
      );

      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.contains(`${currentUserEmail} has already been invited`).should(
        'exist'
      );
      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiChip-label')
        .should('not.exist');
    });

    it('Should not be able to delete added users with backspace', function () {
      const name = initialDBData.users.user2.lastName;
      const email = initialDBData.users.user2.email;
      const threeLetterQuery = 'abc';

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(name);
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('.MuiChip-label').should('contain.text', name);

      cy.get('[data-cy="invite-user-autocomplete"]').type(threeLetterQuery);
      cy.get('[data-cy="invite-user-autocomplete"]').type(
        '{backspace}{backspace}{backspace}{backspace}{backspace}'
      ); // 5 backspaces

      cy.get('.MuiChip-label').should('contain.text', name);
      cy.get('[data-cy="invite-user-autocomplete"] input').should('be.empty');
    });
  });

  describe('Accepting invites', () => {
    beforeEach(() => {
      cy.resetDB(true);
      cy.getAndStoreFeaturesEnabled();
    });

    it('Should be able to accept invite with the code and then see that in log', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }
      cy.setCoProposerInvites({
        emails: [faker.internet.email()],
        proposalPk: 1,
      }).then((response) => {
        cy.login('user3', initialDBData.roles.user);
        cy.visit('/');
        cy.get('[data-cy=join-proposal-btn]').click();
        cy.get('#code').type(response.setCoProposerInvites[0].code ?? '');
        cy.get('[data-cy="invitation-submit"]').click();
        cy.get('[data-testid="VisibilityIcon"]').first().click();
        cy.get('.MuiTabs-flexContainer > #horizontal-tab-1').click();
        cy.get('[data-cy=questionary-details-view]').should(
          'contain.text',
          initialDBData.users.user3.lastName
        );
        cy.logout();

        cy.login('officer', initialDBData.roles.userOfficer);
        cy.visit('/');
      });
      cy.get('[data-testid="VisibilityIcon"] > path').first().click();
      cy.get('[data-cy="proposal-review-tabs"]').contains('Logs').click();
      cy.get('[data-cy="event-logs-table"]').contains(
        'PROPOSAL_CO_PROPOSER_INVITE_SENT'
      );
      cy.get('[data-cy="event-logs-table"]').contains(
        'PROPOSAL_CO_PROPOSER_INVITE_ACCEPTED'
      );
    });

    it('Should log sent and accepted data access invites', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
        this.skip();
      }

      cy.login('user1', initialDBData.roles.user).then(() => {
        const api = getE2EApi(window.localStorage.getItem('token'));

        return api.setDataAccessInvites({
          input: {
            emails: [initialDBData.users.user3.email],
            proposalPk: initialDBData.proposal.id,
          },
        });
      });

      cy.login('user3', initialDBData.roles.user).then(() => {
        const api = getE2EApi(window.localStorage.getItem('token'));

        return api.acceptDataAccessInvite({
          proposalId: initialDBData.proposal.shortCode,
        });
      });

      cy.login('officer', initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.get('[data-testid="VisibilityIcon"] > path').first().click();
      cy.get('[data-cy="proposal-review-tabs"]').contains('Logs').click();
      cy.get('[data-cy="event-logs-table"]').contains(
        'PROPOSAL_DATA_ACCESS_INVITE_SENT'
      );
      cy.get('[data-cy="event-logs-table"]').contains(
        'PROPOSAL_DATA_ACCESS_INVITE_ACCEPTED'
      );
    });
  });

  describe('Previous collaborators', () => {
    const prevCollabLastName = initialDBData.users.user2.lastName;

    beforeEach(() => {
      cy.resetDB();
      cy.updateFeature({
        action: FeatureUpdateAction.DISABLE,
        featureIds: [FeatureId.EMAIL_SEARCH],
      });
      cy.getAndStoreFeaturesEnabled();

      const email = initialDBData.users.user2.email;

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();

      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[role=presentation]').should('not.contain', prevCollabLastName);

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]').contains(prevCollabLastName).click();
      cy.get('[data-cy="invite-user-submit-button"]')
        .should('be.enabled')
        .click();

      cy.get('#title-input').type(faker.lorem.words(2));
      cy.get('#abstract-input').type(faker.lorem.words(3));

      cy.get('[data-cy="save-and-continue-button"]').click();
      cy.notification({ variant: 'success', text: 'Saved' });

      cy.contains('Submit').click();
      cy.get('[data-cy=confirm-ok]').click();

      cy.contains('Dashboard').click();

      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
    });

    it('Should show previous collaborators', function () {
      cy.get('[data-cy=add-participant-button]').click();
      cy.get('[data-cy="invite-user-autocomplete"]').click();

      cy.get('[role=presentation]').contains(prevCollabLastName);
      cy.get('[data-cy="invite-user-autocomplete"]').should(
        'contain.text',
        'Enter at least 3 characters of a name, or a full email address or username.'
      );
    });

    it('filters previous collaborators by name with email-only search enabled', () => {
      cy.updateFeature({
        action: FeatureUpdateAction.ENABLE,
        featureIds: [FeatureId.EMAIL_SEARCH],
      });
      cy.reload();
      cy.intercept('POST', '/graphql', (request) => {
        if (request.body.operationName === 'getPreviousCollaborators') {
          request.alias = 'previousCollaborators';
        }
      });
      cy.get('[data-cy="add-participant-button"]').click();
      cy.wait('@previousCollaborators');

      const input = '[data-cy="invite-user-autocomplete"] input';
      cy.get(input).type('a');
      cy.get('[role=presentation]').contains('Type at least 3 characters.');
      cy.get(input).clear().type('alex@');
      cy.get('[role=presentation]').contains(
        'Keep typing the full email address.'
      );
      cy.get(input).clear().type(initialDBData.users.user3.lastName);
      cy.get('[role=presentation]').contains(
        `No previous collaborators match "${initialDBData.users.user3.lastName}". Enter a full email address to find someone else.`
      );
      cy.get('[role=presentation]').find('[role="option"]').should('not.exist');

      cy.get(input).clear().type(prevCollabLastName.substring(0, 3));
      cy.get('[role=presentation]').contains(prevCollabLastName).click();
      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('[data-cy="co-proposers"]').contains(prevCollabLastName);
      cy.get('@previousCollaborators.all').should('have.length', 1);
    });

    it('Should switch from previous collaborators to general search', () => {
      cy.intercept('POST', '/graphql', (request) => {
        if (request.body.operationName === 'getPreviousCollaborators') {
          request.alias = 'previousCollaborators';
        }
      });
      cy.get('[data-cy=add-participant-button]').click();
      cy.wait('@previousCollaborators');
      cy.get('[data-cy="invite-user-autocomplete"]').click();
      cy.get('[role=presentation]').contains(prevCollabLastName);

      cy.get('[data-cy="invite-user-autocomplete"] input').type('Daw');
      cy.get('[role=presentation]').contains(
        initialDBData.users.user3.lastName
      );
      cy.get('[role=presentation]').should('not.contain', prevCollabLastName);
      cy.get('[data-cy="invite-user-autocomplete"] input').clear();
      cy.get('[role=presentation]').contains(prevCollabLastName);
      cy.get('@previousCollaborators.all').should('have.length', 1);
    });

    it('ranks previous collaborators ahead of exact name matches', () => {
      cy.updateUserDetails({
        id: initialDBData.users.user3.id,
        userTitle: 'Mr.',
        firstname: 'Ben',
        lastname: initialDBData.users.user3.lastName,
        preferredname: 'Ben',
        email: initialDBData.users.user3.email,
      });

      cy.window().then(async (window) => {
        const api = getE2EApi(window.localStorage.getItem('token'));
        const result = await api.findUsers({ searchText: 'Ben', first: 1 });
        expect(result.findUsers?.users[0]?.id).to.equal(
          initialDBData.users.user2.id
        );
      });

      cy.get('[data-cy=add-participant-button]').click();
      cy.get('[data-cy="invite-user-autocomplete"] input').type('Ben');
      cy.get('[role="listbox"] [role="option"]')
        .first()
        .should('contain.text', prevCollabLastName);
      cy.get('[role="listbox"] [role="option"]').should(
        'contain.text',
        initialDBData.users.user3.lastName
      );
    });

    it('Should update previous collaborator list after adding', function () {
      cy.get('[data-cy=add-participant-button]').click();
      cy.get('[data-cy="invite-user-autocomplete"]').click();

      cy.get('[role=presentation]').contains(prevCollabLastName);
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');

      cy.get('[data-cy="invite-user-autocomplete"]').click();
      cy.get('[role="presentation"] ul[role="listbox"]').should('not.exist');
    });

    it('Should not be able to add single previous collaborator multiple times', function () {
      cy.get('[data-cy=add-participant-button]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').click();
      cy.get('[role=presentation]').contains(prevCollabLastName);

      // Pressing enter multiple times quickly
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');

      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiChip-label')
        .should('have.length', 1);

      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiChip-label')
        .should('contain.text', prevCollabLastName);

      cy.get('[data-cy="invite-user-autocomplete"]').click();
      cy.get('[role="presentation"] ul[role="listbox"]').should('not.exist');
    });

    it('Should not add a previous collaborator when typing quickly and pressing enter', function () {
      const randomSearch = 'abcd';

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(
        `${randomSearch}{enter}`
      );

      cy.get('[data-cy="participant-selector"] .MuiChip-label').should(
        'not.exist'
      );
    });
  });

  describe('Searching for collaborators', () => {
    beforeEach(() => {
      cy.resetDB(true);
      cy.updateFeature({
        action: FeatureUpdateAction.DISABLE,
        featureIds: [FeatureId.EMAIL_SEARCH],
      });
      cy.updateUserDetails({
        id: initialDBData.users.user2.id,
        userTitle: 'Mr.',
        firstname: 'Benjamin',
        lastname: 'Beckley',
        preferredname: 'Nemo',
        email: initialDBData.users.user2.email,
      });
      cy.getAndStoreFeaturesEnabled();
      cy.login('user1', initialDBData.roles.user);
    });

    it('finds an unrelated user by partial first, last and preferred name', () => {
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"] input').type('nj');
      cy.get('[role=presentation]').contains(
        'Please type at least 3 characters'
      );

      for (const search of [
        'njami',
        'eckl',
        'Nemo',
        'Benjamin Beckley',
        'Beckley Benjamin',
        'Nemo Beckley',
        'Beckley Nemo',
        'Nemo Benjamin',
        'Benjamin Nemo',
        'njami emo',
      ]) {
        cy.get('[data-cy="invite-user-autocomplete"] input')
          .clear()
          .type(search);
        cy.get('[role=presentation]').contains(
          initialDBData.users.user2.lastName
        );
      }

      const input = '[data-cy="invite-user-autocomplete"] input';
      cy.get(input).blur().should('have.value', 'njami emo');
      cy.get('[role=presentation]').find('[role="option"]').should('not.exist');
      cy.get(input).click();
      cy.get('[role=presentation]')
        .contains(initialDBData.users.user2.lastName)
        .click();
      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('[data-cy="co-proposers"]').contains(
        initialDBData.users.user2.lastName
      );
    });

    it('finds a new principal investigator by name', () => {
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy="edit-proposer-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"] input').clear().type('Nemo');
      cy.get('[role=presentation]')
        .contains(initialDBData.users.user2.lastName)
        .click();
      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('[data-cy="principal-investigator"] input').should(
        'contain.value',
        initialDBData.users.user2.lastName
      );
    });

    it('keeps an unmatched search when the principal investigator picker loses focus', () => {
      const email = 'unknown-user@example.com';

      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy="edit-proposer-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"] input').clear().type(email);
      cy.get('[role=presentation]').contains(`No results found for "${email}"`);

      cy.get('[data-cy="invite-user-autocomplete"] input').blur();
      cy.get('[data-cy="invite-user-autocomplete"] input').should(
        'have.value',
        email
      );
      cy.get('[data-cy="invite-user-autocomplete"] input').focus();
      cy.get('[role=presentation]').contains(`No results found for "${email}"`);
    });

    it('matches email and oidc identifiers only in full', () => {
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"] input').type('ben.oauth');
      cy.get('[role=presentation]').contains(
        'No results found for "ben.oauth". Try their full username or full email address.'
      );

      cy.window().then(async (window) => {
        const api = getE2EApi(window.localStorage.getItem('token'));
        const userId = initialDBData.users.user2.id;

        for (const searchText of ['ben@inbox', 'ben.oauth']) {
          const result = await api.findUsers({ searchText });
          expect(result.findUsers?.users.map((user) => user.id)).not.to.include(
            userId
          );
        }
        for (const searchText of ['ben@inbox.com', 'ben.oauthsub']) {
          const result = await api.findUsers({ searchText });
          expect(result.findUsers?.users.map((user) => user.id)).to.include(
            userId
          );
        }
      });
    });
  });

  describe('Invites disabled with email search enabled', () => {
    beforeEach(() => {
      cy.resetDB(true);
      cy.updateFeature({
        action: FeatureUpdateAction.DISABLE,
        featureIds: [FeatureId.EMAIL_INVITE],
      });
      cy.updateFeature({
        action: FeatureUpdateAction.ENABLE,
        featureIds: [FeatureId.EMAIL_SEARCH],
      });
      cy.getAndStoreFeaturesEnabled();

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
    });

    it('Should describe email-only search without suggesting names', () => {
      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"] label').should(
        'have.text',
        'Search by email address'
      );
      cy.get('[data-cy="invite-user-autocomplete"]')
        .should(
          'contain.text',
          'Search users by email address: ex. john@gmail.com'
        )
        .and('not.contain.text', 'Search users by name');
    });

    it('Should be able to add user by knowing exact email', function () {
      const lastName = initialDBData.users.user2.lastName;
      const email = initialDBData.users.user2.email;

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]').contains(lastName).click();

      cy.get('[data-cy="invite-user-submit-button"]')
        .should('be.enabled')
        .click();

      cy.get('[data-cy="participant-selector"] .MuiChip-label').should(
        'not.exist'
      );
      cy.get('[data-cy="co-proposers"]').contains(lastName);
    });

    it('Should not be able to use partial user lookup', function () {
      const name = initialDBData.users.user2.lastName;
      const partialName = name.substring(0, 3);

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(partialName);
      cy.get('[role=presentation]').contains('Enter a full email address');
      cy.get('[data-cy="invite-user-autocomplete"]').should(
        'not.contain.text',
        'username'
      );
    });

    it('requires an exact email through GraphQL for a regular user', () => {
      cy.window().then(async (window) => {
        const api = getE2EApi(window.localStorage.getItem('token'));
        const { id, email, lastName } = initialDBData.users.user2;
        for (const searchText of [lastName, 'ben.oauthsub', 'ben@inbox']) {
          const result = await api.findUsers({ searchText });
          expect(result.findUsers).to.deep.equal({ users: [], totalCount: 0 });
        }
        const result = await api.findUsers({ searchText: email });
        expect(result.findUsers?.users.map((user) => user.id)).to.deep.equal([
          id,
        ]);
      });
    });

    it('Should not be able to add an email address when the user does not exist', function () {
      const email = 'unknown-user@email.com';

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]').contains(`No results found for "${email}"`);

      cy.get('[data-cy="invite-user-autocomplete"] input').blur();
      cy.get('[data-cy="invite-user-autocomplete"] input').should(
        'have.value',
        email
      );
      cy.get('[data-cy="invite-user-autocomplete"] input').focus();
      cy.get('[role=presentation]').contains(`No results found for "${email}"`);

      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('[role=presentation]').contains(`No results found for "${email}"`);
      cy.get('[data-cy="invite-user-submit-button"]').should('be.disabled');
      cy.get('[data-cy="participant-selector"] .MuiChip-label').should(
        'not.exist'
      );
    });
    it('Should not be able to add duplicate co-proposer in modal', () => {
      const lastName = initialDBData.users.user2.lastName;
      const email = initialDBData.users.user2.email;

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]').contains(lastName).click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]')
        .contains(`No results found for "${email}"`)
        .should('exist');
    });

    it('Should not be able to add duplicate co-proposer already on proposal', () => {
      const lastName = initialDBData.users.user2.lastName;
      const email = initialDBData.users.user2.email;

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]').contains(lastName).click();
      cy.get('[data-cy="invite-user-submit-button"]')
        .should('be.enabled')
        .click();

      cy.get('[data-cy="add-participant-button"]').click({ force: true });

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]')
        .contains(`No results found for "${email}"`)
        .should('exist');
    });

    it('Should not be able to add duplicate co-proposer when co-proposer is PI', () => {
      const email = initialDBData.users.user1.email;

      cy.get('[data-cy="add-participant-button"]').click();

      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.get('[role=presentation]')
        .contains(`No results found for "${email}"`)
        .should('exist');
    });
  });

  it('lets a user officer search by name through GraphQL and the picker in email-only mode', () => {
    cy.resetDB(true);
    cy.updateFeature({
      action: FeatureUpdateAction.ENABLE,
      featureIds: [FeatureId.EMAIL_SEARCH],
    });
    cy.createProposal({ callId: initialDBData.call.id }).then(
      ({ createProposal }) => {
        expect(createProposal?.primaryKey).to.be.a('number');
        cy.login('officer', initialDBData.roles.userOfficer);
        cy.visit(`/ProposalEdit/${createProposal?.primaryKey}`);
      }
    );

    const user = initialDBData.users.user3;
    const searchText = user.lastName.substring(0, 3);
    cy.window().then(async (window) => {
      const api = getE2EApi(window.localStorage.getItem('token'));
      const result = await api.getUsers({ searchText });
      expect(result.users?.users.map((match) => match.id)).to.include(user.id);
    });

    cy.get('[data-cy="add-participant-button"]').click();
    cy.get('[data-cy="invite-user-autocomplete"] input').type(searchText);
    cy.get('[role="option"]').contains(user.lastName).click();
    cy.get('[data-cy="invite-user-submit-button"]').click();
    cy.get('[data-cy="co-proposers"]').contains(user.lastName);
  });

  it('lets only permitted API access tokens list and search users through the users query', () => {
    cy.resetDB(true);
    cy.updateFeature({
      action: FeatureUpdateAction.ENABLE,
      featureIds: [FeatureId.EMAIL_SEARCH],
    });

    const user = initialDBData.users.user2;
    const searchText = user.lastName.substring(0, 3);
    cy.createApiAccessToken({
      name: 'User directory access',
      accessPermissions: JSON.stringify({ 'UserQueries.getAll': true }),
    }).then(async ({ createApiAccessToken }) => {
      const api = getE2EApi(createApiAccessToken.accessToken);
      const list = await api.getUsers({});
      expect(list.users?.users.map((match) => match.id)).to.include(user.id);
      const search = await api.getUsers({ searchText });
      expect(search.users?.users.map((match) => match.id)).to.include(user.id);
      const paged = await api.getUsers({ first: 1 });
      expect(paged.users?.users).to.have.length(1);
      const found = await api.findUsers({ searchText });
      expect(found.findUsers).to.be.null;
    });

    cy.createApiAccessToken({
      name: 'Single user access only',
      accessPermissions: JSON.stringify({ 'UserQueries.get': true }),
    }).then(async ({ createApiAccessToken }) => {
      const api = getE2EApi(createApiAccessToken.accessToken);
      const result = await api.getUsers({ searchText });
      expect(result.users).to.be.null;
    });
  });

  for (const emailSearchEnabled of [true, false]) {
    it(`offers invitations for unmatched addresses when email-only search is ${emailSearchEnabled ? 'on' : 'off'}`, () => {
      cy.resetDB(true);
      cy.updateFeature({
        action: FeatureUpdateAction.ENABLE,
        featureIds: [FeatureId.EMAIL_INVITE],
      });
      cy.updateFeature({
        action: emailSearchEnabled
          ? FeatureUpdateAction.ENABLE
          : FeatureUpdateAction.DISABLE,
        featureIds: [FeatureId.EMAIL_SEARCH],
      });
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy="add-participant-button"]').click();

      const input = '[data-cy="invite-user-autocomplete"] input';
      const clickedEmail = 'click-invite@example.com';
      const keyboardEmail = 'keyboard-invite@example.com';
      cy.get(input).type(clickedEmail);
      cy.contains(`No matching user. Invite ${clickedEmail} via email`).should(
        'be.visible'
      );
      cy.contains(`Invite ${clickedEmail} via email`).click();
      cy.get(input).type(keyboardEmail);
      cy.contains(`Invite ${keyboardEmail} via email`).should('be.visible');
      cy.get(input).type('{enter}');

      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('[data-cy="invites-chips"]')
        .should('contain.text', clickedEmail)
        .and('contain.text', keyboardEmail);
    });
  }

  describe('Accepting co-proposer invites without code', () => {
    beforeEach(() => {
      cy.resetDB(true);
      cy.getAndStoreFeaturesEnabled();
    });

    it('Should be able to view and accept the outstanding invites with the proposal information', function () {
      cy.login('user3', initialDBData.roles.user);
      cy.visit('/');

      // Check notification box appears
      cy.get('[data-testid="proposal-invite-notification"]').should('exist');
      cy.get('[data-testid="proposal-invite-notification"]').should(
        'contain.text',
        'outstanding invitation'
      );
      // Proposal should NOT be in the table before accepting
      cy.get('[data-cy="proposal-table"]').should('exist');
      cy.get('[data-cy="proposal-table"]').should(
        'not.contain.text',
        initialDBData.proposal.title
      );
      cy.get('[data-testid="view-invitations-btn"]').click();
      // Dialog should open and show proposal info
      cy.get('[data-testid="proposal-invite-dialog"]').should('exist');
      cy.get('[data-testid="proposal-invite-dialog"]').should(
        'contain.text',
        initialDBData.proposal.title
      );
      cy.get('[data-testid="proposal-invite-dialog"]').should(
        'contain.text',
        initialDBData.users.user1.firstName
      );
      cy.get(`[data-testid=accept-invite-btn-1]`).click();
      // Success snackbar and dialog closes
      cy.get('.notistack-MuiContent-success').should('exist');
      // Proposal should now be in the table after accepting
      cy.get('[data-cy="proposal-table"]').should(
        'contain.text',
        initialDBData.proposal.title
      );
    });
  });

  describe('Inviting data access users', () => {
    // Not a seeded user: an email that already belongs to one is resolved by
    // the selector and added as a data access user outright, so no invite is
    // created.
    const email = 'jane@example.com';

    // Scoped twice over: the upcoming experiments table above this one also has
    // a Proposal ID column, and the seed leaves user1 as PI on two accepted
    // proposals, so neither the table nor the row can be left implicit.
    const openDataAccessUsers = () =>
      cy
        .get('[data-cy="proposal-table"]')
        .contains('tr', initialDBData.proposal.shortCode)
        .find('[data-cy="view-data-access-users-icon"]')
        .click();

    beforeEach(function () {
      cy.resetDB(true);
      // DATA_ACCESS_USERS defaults to disabled, so it has to be turned on
      // explicitly rather than assumed.
      cy.updateFeature({
        action: FeatureUpdateAction.ENABLE,
        featureIds: [FeatureId.DATA_ACCESS_USERS],
      });
      cy.getAndStoreFeaturesEnabled().then(() => {
        if (!featureFlags.getEnabledFeatures().get(FeatureId.EMAIL_INVITE)) {
          this.skip();
        }
      });

      // "View data access users" is only offered to the PI of a proposal whose
      // public status is ACCEPTED, which needs the proposal submitted and its
      // final status accepted. The seeded proposal is already all three —
      // proposer_id 1 (user1), submitted, final_status ACCEPTED — so setting it
      // up again here only earns a "Proposal has been submitted already".
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.finishedLoading();
    });

    it('PI should be able to invite a data access user by email', () => {
      openDataAccessUsers();

      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"]').type(email);
      cy.contains(`Invite ${email} via email`).should('exist');
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('[data-cy="invite-user-submit-button"]').click();

      cy.get('[data-cy="invites-chips"]').should('contain.text', email);

      cy.get('[data-cy="save-data-access-users-modal"]').click();
      cy.notification({
        variant: 'success',
        text: 'Data access users updated successfully!',
      });

      // Reopening reads the invite back off the proposal, so this is what
      // proves it was persisted rather than only held in component state.
      openDataAccessUsers();
      cy.get('[data-cy="invites-chips"]').should('contain.text', email);
      cy.get('[data-cy="close-data-access-users-modal"]').click();

      // It should also reach the proposal summary, listed under data access
      // users rather than co-proposers.
      cy.get('[data-cy="proposal-table"]')
        .contains('tr', initialDBData.proposal.shortCode)
        .find('[data-testid="VisibilityIcon"]')
        .click();

      // The seeded proposal is notified, so it opens behind Comment/Proposal
      // tabs and lands on Comment.
      cy.contains('[role="tab"]', 'Proposal').click();

      cy.get('[data-cy="questionary-details-view"]').should('exist');
      cy.get('[data-cy="data-access-users-list"]').should(
        'contain.text',
        `${email} (invited)`
      );
    });

    it('PI can find and add a data access user by name', () => {
      cy.updateFeature({
        action: FeatureUpdateAction.DISABLE,
        featureIds: [FeatureId.EMAIL_SEARCH],
      });
      cy.getAndStoreFeaturesEnabled();
      cy.reload();
      cy.finishedLoading();
      openDataAccessUsers();

      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"] input').type('Daw');
      cy.get('[role=presentation]')
        .contains(initialDBData.users.user3.lastName)
        .click();
      cy.get('[data-cy="invite-user-submit-button"]').click();
      cy.get('[data-cy="save-data-access-users-modal"]').click();
      cy.notification({
        variant: 'success',
        text: 'Data access users updated successfully!',
      });
      openDataAccessUsers();
      cy.contains(initialDBData.users.user3.lastName);
    });
  });
});
