import { isObjectIdOrHexString } from 'mongoose';
import { HttpError } from './HttpError.js';

export function validateObjectId(id) {
  if (!isObjectIdOrHexString(id)) throw new HttpError(400, 'Identificador inválido');
}
