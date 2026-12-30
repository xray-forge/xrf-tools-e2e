import { beforeAll, describe, expect, it } from "@jest/globals";

import { resource } from "#/xrf-cli/test/constants";
import { envelopeAt } from "#/xrf-cli/test/envelope";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/** The AI map's checks of a level that ships no map: each skipped. */
const NO_AI_MAP = [
  { id: "level.ai.read", status: "skipped", findings: [] },
  { id: "level.ai.links", status: "skipped", findings: [] },
  { id: "level.ai.graph", status: "skipped", findings: [] },
  { id: "level.spawn.separators", status: "skipped", findings: [] },
];

describe("xray-level verify sectors and portals", () => {
  const box = new Sandbox(__filename);
  const scenarios: Array<string> = ["sectors", "invalid-sectors", "truncated-portals"];

  let valid: CliResult;
  let invalid: CliResult;

  beforeAll(() => {
    for (const name of scenarios) {
      box.copyIn(resource(`levels/${name}`), name);
    }

    valid = box.run("xray-level verify", [box.at("sectors"), "--report", box.at("sectors.json")]);
    // Verbose, because findings are listed under their check only then.
    invalid = box.run(
      "xray-level verify",
      [box.at("invalid-sectors"), "--report", box.at("invalid-sectors.json"), "--verbose"],
      { expectExit: 3 }
    );
    box.run("xray-level verify", [box.at("truncated-portals"), "--report", box.at("truncated-portals.json")], {
      expectExit: 3,
    });
  });

  it("should accept linked sectors and portals with three and six vertices", () => {
    expect(envelopeAt(box.at("sectors.json"))).toMatchObject({
      exitCode: 0,
      result: {
        status: "passed",
        checks: [
          { id: "level.read", status: "passed", findings: [] },
          { id: "level.ranges", status: "passed", findings: [] },
          { id: "level.geometry", status: "passed", findings: [] },
          ...NO_AI_MAP,
        ],
      },
    });
    expect(box.json("sectors.json")).toMatchSnapshot();
  });

  it("should count sectors, portal references and static lights including the sun", () => {
    expect(valid.stdout).toEqual(
      expect.arrayContaining([
        "2 sectors joined by 2 portals, named 4 times between them",
        "2 static lights, one of them the sun",
      ])
    );
    expect(valid).toMatchSnapshot();
  });

  it("should report invalid roots, portal references and both portal sides together", () => {
    expect(envelopeAt(box.at("invalid-sectors.json"))).not.toHaveProperty("error");
    expect(envelopeAt(box.at("invalid-sectors.json"))).toMatchObject({
      exitCode: 3,
      result: {
        status: "failed",
        checks: [
          { id: "level.read", status: "passed", findings: [] },
          {
            id: "level.ranges",
            status: "failed",
            findings: [
              { ruleId: "level.portals.sector.out_of_range" },
              { ruleId: "level.portals.sector.out_of_range" },
              { ruleId: "level.sectors.portal.out_of_range" },
              { ruleId: "level.sectors.root.out_of_range" },
            ],
          },
          {
            id: "level.geometry",
            status: "failed",
            findings: [
              { ruleId: "level.portals.not_a_polygon", message: expect.stringContaining("spans 2 vertices") },
              { ruleId: "level.portals.not_a_polygon", message: expect.stringContaining("spans 7 vertices") },
            ],
          },
          ...NO_AI_MAP,
        ],
      },
    });
    expect(box.json("invalid-sectors.json")).toMatchSnapshot();
  });

  it("should print every sector and portal finding with the total count", () => {
    expect(invalid).toMatchSnapshot();
  });

  it("should reject a partial portal record as a read finding", () => {
    expect(envelopeAt(box.at("truncated-portals.json"))).toMatchObject({
      exitCode: 3,
      result: {
        status: "failed",
        checks: expect.arrayContaining([
          expect.objectContaining({
            id: "level.read",
            status: "failed",
            findings: [
              expect.objectContaining({
                ruleId: "level.read",
                message: expect.stringContaining("159 bytes"),
              }),
            ],
          }),
        ]),
      },
    });
    expect(box.json("truncated-portals.json")).toMatchSnapshot();
  });

  it("should preserve fixture bytes and write only the requested reports", () => {
    expect(box.manifest({ normalized: scenarios.map((name) => `${name}.json`) })).toMatchSnapshot();
  });
});
