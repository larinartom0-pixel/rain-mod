using RWCustom;
using UnityEngine;

namespace LivingCycles
{
    public enum JumpEvaluation
    {
        Walkable,
        NormalJump,
        PounceJump,
        WallJump,
        Unreachable
    }

    public static class ParkourSolver
    {
        public static JumpEvaluation EvaluateGapOrLedge(Player p, Vector2 targetPos)
        {
            Room room = p.room;
            if (room == null) return JumpEvaluation.Walkable;

            Vector2 start = p.mainBodyChunk.pos;
            float dx = targetPos.x - start.x;
            float dy = targetPos.y - start.y;
            float dir = Mathf.Sign(dx);
            if (Mathf.Abs(dx) < 22f && Mathf.Abs(dy) < 22f) return JumpEvaluation.Walkable;

            float speedFactor = p.slugcatStats?.runspeedFac ?? 1f;

            // 1. Check if walking forward stays over solid floor
            IntVector2 aheadTile = room.GetTilePosition(start + new Vector2(dir * 26f, -22f));
            bool floorAhead = room.GetTile(aheadTile).Solid || room.GetTile(aheadTile).Terrain == Room.Tile.TerrainType.Slope;

            if (floorAhead && dy < 24f && Mathf.Abs(dx) < 120f)
            {
                return JumpEvaluation.Walkable;
            }

            // 2. Simulate Normal Jump arc
            Vector2 normalVel = new Vector2(dir * (5.2f * speedFactor), 8.6f);
            if (SimulateArc(room, start, normalVel, targetPos, 38))
            {
                return JumpEvaluation.NormalJump;
            }

            // 3. Simulate Pounce (Crouch + Charge + Jump) arc for wide pits
            Vector2 pounceVel = new Vector2(dir * (10.4f * speedFactor), 9.4f);
            if (SimulateArc(room, start, pounceVel, targetPos, 46))
            {
                return JumpEvaluation.PounceJump;
            }

            // 4. Check if vertical wall exists nearby for Wall-Jump climbing
            if (dy > 38f && HasWallForWallJump(room, start, dir))
            {
                return JumpEvaluation.WallJump;
            }

            return JumpEvaluation.Unreachable;
        }

        public static bool SimulateArc(Room room, Vector2 start, Vector2 initialVel, Vector2 targetPos, int maxTicks)
        {
            Vector2 pos = start;
            Vector2 vel = initialVel;
            float gravity = room.gravity * 0.9f;

            for (int t = 0; t < maxTicks; t++)
            {
                pos += vel;
                vel.x *= 0.985f;
                vel.y -= gravity;

                if (pos.y < 0f) return false;

                IntVector2 tilePos = room.GetTilePosition(pos);
                Room.Tile tile = room.GetTile(tilePos);

                // Mid-air pole grab is a valid safe landing in Rain World
                if (tile.verticalBeam || tile.horizontalBeam)
                {
                    return true;
                }

                // Ceiling or wall collision mid-arc
                if (tile.Solid)
                {
                    // Landing on top surface near target height
                    if (vel.y <= 0f && Mathf.Abs(pos.x - targetPos.x) < 110f)
                        return true;
                    return false;
                }

                if (Vector2.Distance(pos, targetPos) < 28f)
                {
                    return true;
                }

                // Check tile directly below current arc position
                Room.Tile below = room.GetTile(new IntVector2(tilePos.x, tilePos.y - 1));
                if (t > 6 && vel.y < 0f && (below.Solid || below.Terrain == Room.Tile.TerrainType.Slope))
                {
                    if (pos.x * Mathf.Sign(initialVel.x) >= start.x * Mathf.Sign(initialVel.x) + 30f)
                        return true;
                }
            }

            return false;
        }

        public static bool HasWallForWallJump(Room room, Vector2 origin, float preferDir)
        {
            IntVector2 baseTile = room.GetTilePosition(origin);
            for (int offset = 1; offset <= 3; offset++)
            {
                if (room.GetTile(baseTile.x + (int)(preferDir * offset), baseTile.y + 1).Solid)
                    return true;
                if (room.GetTile(baseTile.x - (int)(preferDir * offset), baseTile.y + 1).Solid)
                    return true;
            }
            return false;
        }
    }
}
