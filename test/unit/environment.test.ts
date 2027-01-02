import { readEnvironment } from "../../src/config/environment";

describe("readEnvironment", () => {
  it("uses the default port when PORT is absent", () => {
    expect(readEnvironment({})).toEqual({ port: 3000 });
  });

  it.each([1, 8080, 65535])("accepts port %i", (port) => {
    expect(readEnvironment({ PORT: String(port) })).toEqual({ port });
  });

  it.each(["", "0", "65536", "-1", "3e3", "3000.5", " 3000", "abc"])(
    "rejects invalid PORT %j without including its value in the error",
    (PORT) => {
      expect(() => readEnvironment({ PORT })).toThrow(
        /^PORT must be an integer between 1 and 65535$/,
      );
    },
  );
});
