/** Why a level definition was refused. A plain value, not an exception. */
export class InvalidLevel {
  constructor(readonly reason: string) {}
}
