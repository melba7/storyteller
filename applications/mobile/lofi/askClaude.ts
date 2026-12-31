// LOFI-FORK: "Ask anything" answered online by Claude, with Mo's own key (see FORK.md).
import Anthropic from "@anthropic-ai/sdk"
import * as SecureStore from "expo-secure-store"

/** Claude reads more of the book than the iPhone's model can: about a short chapter. */
export const CLAUDE_LETTERS = 40000
export const CLAUDE_MOST = 40

const MODEL = "claude-opus-5-6"
const KEY = "ask.claudeKey"

/** The key Mo pasted, kept in the iPhone's keychain. Null when there is none. */
export async function claudeKey(): Promise<string | null> {
  return SecureStore.getItemAsync(KEY)
}

export async function keepClaudeKey(key: string | null): Promise<void> {
  if (key === null) await SecureStore.deleteItemAsync(KEY)
  else await SecureStore.setItemAsync(KEY, key.trim())
}

const SO_FAR =
  "You answer a reader's questions about the novel they are reading. Use only the numbered " +
  "passages you are given. They are taken from what the reader has read so far, in the book's " +
  "order, and the last one is where the reader is now. Never say or guess what happens after " +
  "them, and do not use anything you know about this book from elsewhere, even if you " +
  "recognise it. A question about what will happen later is not answered yet. Read carefully " +
  "who does what, and name the person the passages name. People in a novel can lie or be " +
  "wrong: tell what the passages show."

const WHOLE_BOOK =
  "You answer a reader's questions about a novel. Use only the numbered passages you are " +
  "given. They are taken from anywhere in the book, in the book's order. Do not use anything " +
  "you know about this book from elsewhere. Read carefully who does what, and name the person " +
  "the passages name. People in a novel can lie or be wrong: tell what the passages show."

/**
 * The question as Claude reads it. The parts are the same as for the iPhone's model
 * (AppleBookAnswer.swift), so `readAnswer` reads both answers alike.
 */
export function claudeRequest(
  question: string,
  passages: string[],
  whole: boolean,
  earlier: string,
): { system: string; prompt: string } {
  const numbered = passages.map((text, i) => `[${i + 1}] ${text}`)
  if (!whole && numbered.length > 0) {
    numbered[numbered.length - 1] += "\n(The reader is here.)"
  }
  const before = earlier
    ? `Asked and answered just before:\n${earlier}\n\n`
    : ""
  const none = whole
    ? "The passages found do not tell."
    : "That has not come up yet in what you have read."
  const prompt =
    `${numbered.join("\n\n")}\n\n${before}The reader asks: ${question}\n\n` +
    'Write two parts. First a line "Quotes:" followed by one to three short sentences copied ' +
    "word for word from the passages that answer the question, each with its passage number " +
    'in brackets, like [2]. Then a line "Answer:" followed by the answer in two to four short ' +
    "sentences in your own words, in the language of the question. If no passage answers it, " +
    `write "Quotes: none" and then "Answer:" with "${none}" in that language.`
  return { system: whole ? WHOLE_BOOK : SO_FAR, prompt }
}

/** What went wrong, in words for the reader, and whether asking again may help. */
export type ClaudeFailure = { why: string; again?: true; key?: true }

export function claudeFailure(error: unknown): ClaudeFailure {
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return { why: "Claude did not accept your key.", key: true }
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return {
      why: "Claude can’t be reached. Check your connection, or switch Claude off to ask your iPhone.",
      again: true,
    }
  }
  return { why: "Claude could not answer. Try again in a moment.", again: true }
}

/** Claude's answer, or the reason there is none. */
export async function askClaude(
  key: string,
  question: string,
  passages: string[],
  whole: boolean,
  earlier: string,
): Promise<{ answer: string } | ClaudeFailure> {
  const { system, prompt } = claudeRequest(question, passages, whole, earlier)
  try {
    const client = new Anthropic({ apiKey: key, timeout: 60_000 })
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      // A reader waits for the answer, and finding it in the passages needs little thought.
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: prompt }],
    })
    if (response.stop_reason === "refusal") {
      return { why: "Claude would not answer this one." }
    }
    const answer = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim()
    return answer ? { answer } : { why: "Claude would not answer this one." }
  } catch (error) {
    return claudeFailure(error)
  }
}
