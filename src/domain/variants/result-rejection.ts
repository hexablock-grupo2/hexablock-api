/** Why a variant refused a submitted result. A plain value, not an exception. */
export class ResultRejection {
  constructor(readonly reason: string) {}
}
