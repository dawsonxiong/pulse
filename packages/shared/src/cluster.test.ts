import { describe, expect, it } from "vitest";
import { findMatchingStory, jaccard, tokenizeTitle } from "./cluster";
import type { ClusterCandidate } from "./types";

const now = new Date("2026-09-02T12:00:00.000Z");

describe("tokenizeTitle", () => {
  it("drops stopwords and punctuation, keeps version tokens", () => {
    expect(tokenizeTitle("Announcing Rust 1.81.1!")).toEqual(["rust", "1.81.1"]);
  });

  it("treats spellings of the same name and version alike", () => {
    expect(tokenizeTitle("Postgres v18.0 is out.")).toEqual(
      tokenizeTitle("PostgreSQL 18 Released"),
    );
    expect(tokenizeTitle("K8s 1.38")).toEqual(tokenizeTitle("Kubernetes v1.38"));
  });

  it("keeps single-digit versions and part numbers", () => {
    expect(tokenizeTitle("Prisma 7")).toEqual(["prisma", "7"]);
    expect(tokenizeTitle("Rust for Beginners, Part Three")).toEqual(
      tokenizeTitle("Rust for Beginners, Part III"),
    );
  });
});

describe("jaccard", () => {
  it("is 1 for identical token sets", () => {
    expect(jaccard(["rust", "1.81"], ["rust", "1.81"])).toBe(1);
  });
});

describe("findMatchingStory", () => {
  const rustStory: ClusterCandidate = {
    storyId: "story-1",
    title: "Announcing Rust 1.81.0",
    publishedAt: new Date("2026-09-02T08:00:00.000Z"),
  };

  it("clusters near-identical titles inside the 48h window", () => {
    const match = findMatchingStory(
      "Announcing Rust 1.81.0",
      new Date("2026-09-02T09:00:00.000Z"),
      [rustStory],
      now,
    );
    expect(match).toBe("story-1");
  });

  it("does not cluster unrelated titles even when they share one token", () => {
    const match = findMatchingStory(
      "Postgres 18 Released",
      new Date("2026-09-02T09:00:00.000Z"),
      [rustStory],
      now,
    );
    expect(match).toBeNull();
  });

  const matchTitles = (title: string, existing: string) =>
    findMatchingStory(
      title,
      new Date("2026-09-02T09:00:00.000Z"),
      [{ ...rustStory, title: existing }],
      now,
    );

  it.each([
    ["Postgres 18 is out", "PostgreSQL 18 Released"],
    ["What's new in PostgreSQL 18", "PostgreSQL 18 Released"],
    ["Rust 1.81 is now available", "Announcing Rust 1.81.0"],
  ])("clusters %j with %j", (title, existing) => {
    expect(matchTitles(title, existing)).toBe("story-1");
  });

  it.each([
    [
      "Best practices for Well-Architected optimization with AWS Ops Agent – Part 2",
      "Best practices for Well-Architected optimization with AWS Ops Agent – Part 1",
    ],
    [
      "Understanding GraphQL for Beginners–Part Two",
      "Understanding GraphQL for Beginners–Part One",
    ],
    ["Prisma 7 released", "Prisma 6 released"],
    ["Postgres 18 is out", "MySQL 18 is out"],
  ])("keeps %j apart from %j", (title, existing) => {
    expect(matchTitles(title, existing)).toBeNull();
  });

  it("ignores candidates older than 48 hours", () => {
    const old: ClusterCandidate = {
      storyId: "story-old",
      title: "Announcing Rust 1.81.0",
      publishedAt: new Date("2026-08-30T08:00:00.000Z"),
    };
    const match = findMatchingStory(
      "Announcing Rust 1.81.0",
      new Date("2026-09-02T09:00:00.000Z"),
      [old],
      now,
    );
    expect(match).toBeNull();
  });
});
