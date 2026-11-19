import { describe, expect, it } from "vitest";
import { separerMessage } from "./messages";

describe("separerMessage", () => {
  it("garde la phrase lisible et met le détail technique à part", () => {
    expect(separerMessage("Transcription : échec (Cannot find an appropriate cached snapshot folder)")).toEqual({
      resume: "Transcription : échec",
      detail: "Cannot find an appropriate cached snapshot folder",
    });
  });

  it("accepte un point après la parenthèse, comme dans les messages du worker", () => {
    expect(separerMessage("Transcription : échec (pass 'local_files_only=False' as input.).").resume).toBe("Transcription : échec");
  });

  it("laisse intact un message sans détail", () => {
    expect(separerMessage("Le texte de ce qui est dit, avec les timecodes.")).toEqual({
      resume: "Le texte de ce qui est dit, avec les timecodes.",
      detail: null,
    });
  });
});
