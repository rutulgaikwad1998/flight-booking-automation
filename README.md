# BlazeDemo Flight Booking Automation

A TypeScript and Playwright Test framework for automating the BlazeDemo flight-booking scenario from the Dyad Technologies assessment. The test searches Boston to London, selects the cheapest available flight dynamically, completes a demo booking, and validates the confirmation.

## What the framework covers

- Page Object Model (POM) separation between browser interactions and test assertions.
- Dynamic extraction and price comparison of available flights.
- Faker-generated passenger data for each test run.
- Allure steps, metadata, attachments, and HTML reporting.
- Screenshots and traces retained when tests fail.
- Manually triggered GitHub Actions execution for controlled test runs.

## Tools and prerequisites

| Tool/package | Purpose |
| --- | --- |
| Node.js 22.13+ (or 20.19+) and npm 10+ | Runtime and dependency management |
| `@playwright/test` | Browser automation, assertions, and test runner |
| `typescript` and `@types/node` | TypeScript compilation and Node.js types |
| `@faker-js/faker` | Fresh fictional passenger data |
| `allure-playwright` | Playwright reporter that writes Allure results |
| `allure-js-commons` | Allure steps, labels, parameters, and attachments |
| `allure-commandline` | Generates and serves the HTML report |
| `dotenv` | Loads local environment settings from `.env` |
| Java 17+ | Required by Allure Commandline |

Playwright Chromium is required. Install it through the commands below; CI installs its Linux system dependencies as well.

## Local setup

From the repository root, run:

```powershell
npm ci
npx playwright install chromium
Copy-Item .env.example .env
```

For macOS/Linux Bash:

```bash
npm ci
npx playwright install chromium
cp .env.example .env
```

Set `BASE_URL` in `.env` to the BlazeDemo base URL. `.env.example` contains the variable name and a non-secret example value. The framework fails fast when `BASE_URL` is missing or blank.

Run the test and type-check:

```powershell
npm run typecheck
npm test
```

Optional Playwright modes:

```powershell
npm run test:headed
npm run test:debug
```

## Framework structure

```text
config/
  environment.ts             Loads and validates BASE_URL
pages/
  home-page.ts               Opens BlazeDemo and searches for flights
  flight-results-page.ts     Reads flight details and selects a result
  purchase-page.ts           Enters passenger and demo payment details
  confirmation-page.ts       Reads booking confirmation data
test-data/
  passenger-data.ts          Creates per-run Faker passenger data
tests/
  flight-booking.spec.ts     End-to-end scenario, assertions, and Allure reporting
utils/
  flight-pricing.ts          Finds the lowest-priced flight
  logger.ts                  Provides structured test logging
  money.ts                   Parses displayed currency values
.github/workflows/
  playwright.yml             GitHub Actions test workflow
playwright.config.ts         Browser, reporter, retries, and failure artifacts
tsconfig.json                TypeScript compiler settings
package.json                 Commands and development dependencies
```

### Page Object Model

Each page class owns the locators and actions for one page. For example, `FlightResultsPage` extracts airline, flight number, and price, then selects the row identified by the test. The test itself coordinates the journey and owns the scenario assertions. Shared utilities handle pricing, money parsing, logging, and data generation.

Locators use Playwright's auto-waiting behavior. The framework does not use fixed sleeps.

### Test scenario and validations

The test opens BlazeDemo, searches Boston to London, extracts the available flight details, and selects the cheapest flight. It then enters Faker-generated passenger data and demo payment details, including the generated passenger name in the **Name on Card** field. After purchase, it captures the booking ID, amount, and masked card details.

The assessment's four required criteria are implemented as real, hard assertions:

1. **Flight availability:** at least one flight must be listed.
2. **Cheapest-flight selection:** the test independently re-reads every price from the results table's price column, checks that the price count matches the flight count, verifies the chosen fare equals the displayed minimum, and checks that no listed fare is lower.
3. **Booking ID:** the confirmation must contain a non-empty booking ID.
4. **Amount verification:** the confirmed amount in cents must equal the selected flight price in cents.

The test also validates that the confirmation amount has a valid currency format and is positive. It attaches the available flights, booking confirmation, and fare comparison as JSON using `testInfo.attach()` before the final amount assertion.

### Known BlazeDemo defect (criterion 4)

The amount-equality assertion is intentionally enabled because the assessment requires it. On the live site, BlazeDemo has been observed to show **United UA954 / $400 / total $914.76** on the purchase page and **$555 USD** on the confirmation page, regardless of the selected flight (for example, a cheapest fare of **$200.98**).

As a result, criterion 4 is expected to fail against the current live site. This is a reported product defect, not a framework error: criteria 1–3 and the preceding booking steps pass, and the `amount-comparison.json` attachment is recorded before the failing assertion as evidence. The assertion is not suppressed with `test.fail()`, `expect.soft()`, or a skip. If BlazeDemo fixes its amount behavior, the same test should pass without changing the assertion.

### Dynamic test data with Faker

`createPassengerData()` in `test-data/passenger-data.ts` generates a new fictitious passenger name, address, city, state, ZIP code, and future card expiration date for each test execution. This prevents the test from relying on a static passenger profile.

The card type and four-digit dummy card value are intentionally fixed for BlazeDemo's demo form. The test does not use or generate real payment information. The confirmation parser masks the card value before it is logged or attached.

## Allure reports

### Generate and view a report locally

After running the test, generate the HTML report and start the local report server:

```powershell
npm run allure:generate
npm run allure:open
```

The generated report is in `allure-report/`; raw results are in `allure-results/`. Java 17+ must be installed and available on `PATH`.

### View an Allure report downloaded from GitHub Actions

The workflow uploads an artifact named `playwright-allure-results`, containing the generated report, raw results, and Playwright failure artifacts.

1. Open the repository's **Actions** tab and select the completed **Playwright Tests** workflow run.
2. Download `playwright-allure-results` from the run's **Artifacts** section. GitHub downloads it as a ZIP file.
3. Open PowerShell in the cloned project root (the folder containing `package.json`). Extract the ZIP and open the generated report:

   ```powershell
   Expand-Archive -LiteralPath "$HOME\Downloads\playwright-allure-results.zip" -DestinationPath ".\downloaded-ci-artifacts" -Force
   npm ci
   npx allure open ".\downloaded-ci-artifacts\allure-report"
   ```

   Change the ZIP path if your browser saved it somewhere else. Run `npm ci` once if the project dependencies are not installed. Java 17+ must be available on `PATH`. `npx allure open` starts a local report server and opens the report in your browser; keep the terminal open while viewing it, then press `Ctrl+C` to stop the server.

If the ZIP contains only `allure-results` and no generated `allure-report` folder, generate the report from those extracted raw results:

```powershell
npx allure generate `
  ".\downloaded-ci-artifacts\allure-results" `
  --clean `
  -o ".\downloaded-ci-artifacts\allure-report"
npx allure open ".\downloaded-ci-artifacts\allure-report"
```

The `test-results/` directory in the same artifact contains failure screenshots and traces. To inspect a trace:

```powershell
npx playwright show-trace ".\downloaded-ci-artifacts\test-results\<trace-file>.zip"
```

Replace `<trace-file>.zip` with the trace filename present in the extracted folder.

## GitHub Actions / CI execution

The workflow at `.github/workflows/playwright.yml` runs only when manually dispatched. Push and pull-request triggers are commented out:

- To start a run manually, open the repository's **Actions** tab, select **Playwright Tests**, and choose **Run workflow**.

The job runs on Ubuntu, has a 15-minute timeout, and cancels an older run when a newer run for the same workflow/ref starts. It performs these steps:

1. Checks out the repository with read-only `contents` permission.
2. Sets up Node.js 22 and Java 17.
3. Installs the locked npm dependencies with `npm ci`.
4. Installs Chromium and its Linux dependencies.
5. Runs `npm run typecheck` and `npm test`.
6. If Playwright reports a failed assertion, marks that step as allowed to fail and adds a workflow warning so report generation and artifact upload can continue.
7. Generates the Allure HTML report when results exist.
8. Uploads Allure results/report and Playwright failure artifacts, including when a test fails; artifacts are retained for 14 days.

Playwright's assertion failures remain failed in the Allure report and test artifacts, while the overall workflow can complete successfully. Install, type-check, report-generation, or artifact-upload errors can still fail the workflow.

### Configure the CI URL

Add a repository Actions secret named `BASE_URL`:

1. Open **Settings → Secrets and variables → Actions**.
2. Select **New repository secret**.
3. Set the name to `BASE_URL` and the value to the target base URL.

The workflow injects this secret as an environment variable. It is not written to the repository or included as an Allure parameter. GitHub does not expose repository secrets to workflows from forked pull requests, so those runs need a trusted branch or maintainer-triggered rerun.

## Security and test-data handling

- Keep local `.env` files out of Git. `.gitignore` excludes `.env`; only the safe `.env.example` template should be committed.
- Store CI configuration in GitHub Actions secrets and never print secret values in logs, attachments, or test output.
- Use only Faker-generated fictional passenger data and the demo card value. Never use real personal or payment information in this test.
- Confirmation card details are masked before logging and reporting. Review any new Allure attachment or logger field before adding it to ensure it does not expose sensitive values.
- The GitHub Actions workflow grants only `contents: read` permission to its token.
- Treat downloaded CI artifacts as internal test output and share them only with people authorized to access the repository.

## Troubleshooting

- **Missing browser executable:** run `npx playwright install chromium`.
- **Allure cannot start or generate a report:** verify Java 17+ is installed and available on `PATH`.
- **`BASE_URL` is missing:** create `.env` locally from `.env.example`, or configure the `BASE_URL` repository secret for Actions.
- **Inspect a failed run:** download the workflow artifact and open the trace with `npx playwright show-trace <trace-file>`.
