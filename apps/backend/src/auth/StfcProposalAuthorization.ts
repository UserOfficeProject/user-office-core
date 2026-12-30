import { injectable } from 'tsyringe';

import { ProposalAuthorization } from './ProposalAuthorization';
import { Proposal } from '../models/Proposal';
import { UserWithRole } from '../models/User';

@injectable()
export class StfcProposalAuthorization extends ProposalAuthorization {
  async hasReadRights(
    agent: UserWithRole | null,
    proposalOrProposalId: Proposal | number
  ): Promise<boolean> {
    if (this.userAuth.isInstrumentScientist(agent)) {
      const proposal = await this.resolveProposal(proposalOrProposalId);

      return (
        !!proposal &&
        (await this.getWorkflowStatusVisibility(agent, proposal)) !== 'hidden'
      );
    } else {
      return super.hasReadRights(agent, proposalOrProposalId);
    }
  }
}
