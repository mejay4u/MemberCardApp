export interface Member {
  id: string;
  name: string;
  memberId: string;
  plan: string;
  group: string;
  memberSince: string;
  validThrough: string;
  dob: string;
  phone: string;
}

/**
 * Matches the C# DTO returned by the .NET Core MemberCard controller.
 * frontImage / backImage are C# byte[] fields; System.Text.Json serialises
 * byte[] as a base64 string, so they arrive over the wire as base64.
 * Decode with: Uint8Array from atob() → TextDecoder('utf-8').decode()
 */
export interface MemberCardResponse {
  success: boolean;
  member: Member;
  /** C# byte[] — base64-encoded SVG image bytes (front of card) */
  frontImage: string;
  /** C# byte[] — base64-encoded SVG image bytes (back of card) */
  backImage: string;
  imageType: string;
}

export type CardSide = 'front' | 'back';
