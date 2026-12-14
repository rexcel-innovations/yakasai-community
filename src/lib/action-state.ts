export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  /** A value shown once, such as a reference number or an activation code. */
  reveal?: { label: string; value: string };
} | null;
