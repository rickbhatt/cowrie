import { uuid } from "expo";

/** A new UUID v4 primary key (native generator; Node's crypto under Jest). */
export function newId(): string {
  return uuid.v4();
}
