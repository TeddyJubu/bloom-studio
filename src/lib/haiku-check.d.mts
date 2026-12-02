export const CHECKER: string
export function checkWith(
  client: { messages: { create(params: object): Promise<{ stop_reason: string | null; content: { type: string; text?: string }[] }> } },
  job: { result: string; request: string; inputs?: string[] },
): Promise<string | null>
