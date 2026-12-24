import { Role } from '../../common/enums/role.enum';

export interface JwtPayload {
  sub: number; // user id
  schoolId: number;
  role: Role;
  sid?: string; // the administrator session, so it can be ended at once
}
