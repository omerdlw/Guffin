import { deflateRawSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { parseCsv, readCsvRecords, toCsv } from "@/social/letterboxd/csv";
import {
  collectFilms,
  fitReview,
  type LetterboxdFile,
  letterboxdFileOf,
  plainReview,
} from "@/social/letterboxd/model";
import { REVIEW_MAX_LENGTH } from "@/social/reviews/model";
import { isZip, readZipText } from "@/social/letterboxd/zip";

function zip(entries: Record<string, string>): Uint8Array {
  const locals: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const nameBytes = Buffer.from(name);
    const data = deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(text.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(text.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, data);
    directory.push(central, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, ...directory, end]));
}

const files = (entries: Partial<Record<LetterboxdFile, string>>) =>
  new Map(Object.entries(entries)) as Map<LetterboxdFile, string>;

describe("csv", () => {
  test("reads quoted fields, doubled quotes and line breaks", () => {
    expect(parseCsv('\uFEFFa,"b,c","d""e"\r\n"x\ny",\n\n')).toEqual([
      ["a", "b,c", 'd"e'],
      ["x\ny", ""],
    ]);
  });

  test("writes what it reads", () => {
    const rows = [["Title", "Review"], ["Crouching Tiger, Hidden Dragon", 'a "b"\nc']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });

  test("keys records by the header", () => {
    expect(readCsvRecords("Name,Year\nAlien,1979\n")).toEqual([
      { Name: "Alien", Year: "1979" },
    ]);
  });
});

describe("letterboxd export", () => {
  test("knows which files to read", () => {
    expect(letterboxdFileOf("diary.csv")).toBe("diary");
    expect(letterboxdFileOf("letterboxd-me/likes/films.csv")).toBe("likes");
    expect(letterboxdFileOf("films.csv")).toBe("likes");
    expect(letterboxdFileOf("deleted/diary.csv")).toBeNull();
    expect(letterboxdFileOf("lists/favourites.csv")).toBeNull();
    expect(letterboxdFileOf("profile.csv")).toBeNull();
  });

  test("unzips the files it wants", async () => {
    const bytes = zip({
      "letterboxd-me/watched.csv": "Date,Name,Year\n2020-05-01,Alien,1979\n",
      "letterboxd-me/deleted/watched.csv": "Date,Name,Year\n",
    });
    expect(isZip(bytes)).toBe(true);
    const texts = await readZipText(bytes, (name) =>
      Boolean(letterboxdFileOf(name)),
    );
    expect([...texts.entries()]).toEqual([
      ["letterboxd-me/watched.csv", "Date,Name,Year\n2020-05-01,Alien,1979\n"],
    ]);
  });

  test("turns review markup into text", () => {
    expect(plainReview("Still <i>holds</i> up &amp; &#8220;wow&#8221;<br />again")).toBe(
      "Still holds up & \u201cwow\u201d\nagain",
    );
  });

  test("cuts a long review at a word", () => {
    const review = fitReview("word ".repeat(REVIEW_MAX_LENGTH));
    expect(review.length).toBeLessThanOrEqual(REVIEW_MAX_LENGTH);
    expect(review.endsWith("word…")).toBe(true);
  });

  test("gathers one film from every file", () => {
    const [matrix, inception] = collectFilms(
      files({
        diary:
          "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n" +
          "2023-01-03,The Matrix,1999,x,4.5,Yes,,2023-01-02\n" +
          "2020-05-02,The Matrix,1999,x,4,,,2020-05-01\n",
        likes: "Date,Name,Year\n2020-06-01,The Matrix,1999\n",
        ratings: "Date,Name,Year,Letterboxd URI,Rating\n2023-01-03,The Matrix,1999,x,5\n",
        reviews:
          "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n" +
          "2023-01-03,The Matrix,1999,x,4.5,Yes,Still great,,2023-01-02\n",
        watched: "Date,Name,Year\n2020-05-01,The Matrix,1999\n",
        watchlist: "Date,Name,Year\n2021-03-03,Inception,2010\n",
      }),
    );
    expect(matrix).toEqual({
      diary: [
        { rewatch: false, watchedOn: "2020-05-01" },
        { rewatch: true, watchedOn: "2023-01-02" },
      ],
      liked: true,
      loggedOn: "2020-05-01",
      name: "The Matrix",
      rating: 5,
      review: "Still great",
      reviewedOn: "2023-01-02",
      watched: true,
      watchlist: false,
      year: 1999,
    });
    expect(inception).toMatchObject({
      name: "Inception",
      watched: false,
      watchlist: true,
      year: 2010,
    });
  });
});
