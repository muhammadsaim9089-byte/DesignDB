import { test } from "node:test";
import assert from "node:assert/strict";
import { Position } from "@xyflow/react";
import { orthogonalPath, pointAtPathMiddle, routeRelationship, type RoutePoint, type RouteRect } from "../src/lib/model/edgeRouting";

function intersects(a: RoutePoint, b: RoutePoint, rect: RouteRect, clearance = 16): boolean {
  const left = rect.x - clearance;
  const right = rect.x + rect.width + clearance;
  const top = rect.y - clearance;
  const bottom = rect.y + rect.height + clearance;
  if (a.y === b.y) return a.y > top && a.y < bottom && Math.max(Math.min(a.x, b.x), left) < Math.min(Math.max(a.x, b.x), right);
  if (a.x === b.x) return a.x > left && a.x < right && Math.max(Math.min(a.y, b.y), top) < Math.min(Math.max(a.y, b.y), bottom);
  return true;
}

test("routes around a table blocking the direct relationship path", () => {
  const obstacle = { x: 120, y: 0, width: 60, height: 100 };
  const route = routeRelationship({ x: 0, y: 50 }, { x: 300, y: 50 }, Position.Right, Position.Left, [obstacle]);

  assert.ok(route);
  for (let i = 1; i < route.length; i++) {
    assert.ok(route[i - 1].x === route[i].x || route[i - 1].y === route[i].y, "every segment is orthogonal");
    assert.equal(intersects(route[i - 1], route[i], obstacle), false, "the route clears the table card");
  }
  assert.match(orthogonalPath(route), /Q/, "corners are rounded for readability");
  assert.deepEqual(pointAtPathMiddle(route), { x: 150, y: -16 });
});

test("keeps a clear relationship direct when there are no blocking tables", () => {
  const route = routeRelationship({ x: 0, y: 0 }, { x: 100, y: 0 }, Position.Right, Position.Left, []);

  assert.deepEqual(route, [{ x: 0, y: 0 }, { x: 100, y: 0 }]);
  assert.equal(orthogonalPath(route!), "M0,0 L100,0");
});
