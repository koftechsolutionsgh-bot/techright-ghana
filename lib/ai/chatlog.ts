import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR, writeData } from "../dataDir";

const FILE = path.join(DATA_DIR, "ai-chats.json");
export interface ChatLogEntry { id: string; at: string; visitor: string; question: string; reply: string; tools: string[] }

/** Keeps the last 500 exchanges so staff can review what the assistant said. Customers are told in the chat that an AI answers. */
export async function logChat(entry: ChatLogEntry) {
  try {
    const all = await readAll();
    all.push(entry);
    await writeData(FILE, JSON.stringify(all.slice(-500), null, 1));
  } catch (e) { console.error("chat log failed", e); }
}

async function readAll(): Promise<ChatLogEntry[]> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch { return []; }
}

/** Newest first. */
export async function listChats(): Promise<ChatLogEntry[]> {
  return (await readAll()).slice().reverse();
}
