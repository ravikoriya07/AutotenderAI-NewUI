import assert from "node:assert/strict";
import test from "node:test";
import { measure } from "../src/features/estimating/takeoffGeometry.ts";
import { parseTakeoffRequest } from "../src/features/estimating/takeoffCommands.ts";

test("drawing commands distinguish opening a sheet from opening a drawing", () => {
  assert.deepEqual(parseTakeoffRequest("Open sheet 2"), {
    type: "page",
    argument: "2",
  });
  assert.deepEqual(parseTakeoffRequest("Open Ground floor.pdf"), {
    type: "open",
    argument: "Ground floor.pdf",
  });
  assert.deepEqual(parseTakeoffRequest("Zoom to 75%"), {
    type: "zoom",
    argument: "75",
  });
  assert.equal(parseTakeoffRequest("Hello"), undefined);
});

test("sheet calibration scales lengths and areas independently of point count", () => {
  const square = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
  assert.equal(measure("wall", square, 2), 6);
  assert.equal(measure("area", square, 2), 4);
  assert.equal(measure("area", square.toReversed(), 2), 4);
  assert.equal(measure("count", square, 2), 4);
});
