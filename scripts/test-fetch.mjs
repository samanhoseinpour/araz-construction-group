// Loaded into the test site with --import: the made-up database host goes to
// the test database on this machine, and email goes nowhere.
const real = globalThis.fetch;

globalThis.fetch = (input, init) => {
  const address = typeof input === "string" ? input : (input.url ?? `${input}`);
  const { hostname } = new URL(address, "http://localhost");
  if (hostname.endsWith("test.invalid"))
    return real(process.env.TEST_DB_ENDPOINT, init);
  if (hostname.endsWith("resend.com"))
    throw new Error("Email is off in the test site.");
  return real(input, init);
};
