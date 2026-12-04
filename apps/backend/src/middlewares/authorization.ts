import { expressjwt } from 'express-jwt';

import { JwtAlg } from '../utils/jwt';

const secret = process.env.JWT_SECRET as string;

const authorization = () =>
  expressjwt({
    credentialsRequired: false,
    secret,
    algorithms: [JwtAlg],
  });

export default authorization;
