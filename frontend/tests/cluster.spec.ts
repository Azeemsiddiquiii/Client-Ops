import { test, expect } from "@playwright/test";

// Opt in only on a disposable installation. This creates a persistent workspace.
test("register and manage an isolated workspace", async ({ page }) => {
  test.skip(process.env.CLIENTOPS_CREATE_WORKSPACE !== "yes");
  const email = "demo-" + Date.now() + "@example.com";
  const password = crypto.randomUUID();
  await page.goto("/");
  await page.getByText("Create an account", { exact: true }).click();
  await page.getByLabel("Full name").fill("Morgan Dale");
  await page.getByLabel("Workspace name").fill("Northwind Studio");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Total clients")).toBeVisible();
  const dialog = page.getByRole("dialog");
  for (const [pageName, kind, name] of [
    ["Companies", "company", "Northwind"],
    ["Clients", "client", "Sam Lee"],
    ["Projects", "project", "Catalog refresh"],
    ["Tasks", "task", "Audit catalog"],
  ]) {
    await page.getByTitle(pageName, { exact: true }).click();
    await page.getByText("New " + kind, { exact: true }).click();
    await dialog.getByLabel("Name", { exact: true }).fill(name);
    if (kind === "company" || kind === "client") {
      await dialog.getByLabel("Email").fill("sample@example.com");
      await dialog.getByLabel("Phone").fill("+1 202 555 0121");
    } else {
      await dialog.getByLabel("Deadline").fill("2030-03-05");
    }
    await dialog.getByText("Create " + kind).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("main").getByText(name)).toBeVisible();
  }
  await page.getByTitle("Clients", { exact: true }).click();
  await page.getByPlaceholder("Search clients…").fill("Sam");
  await page.getByText("Sam Lee").click();
  await expect(dialog.getByText("Catalog refresh")).toBeVisible();
  await dialog.getByText("Edit", { exact: true }).click();
  await dialog.getByLabel("Name", { exact: true }).fill("Sam Lee Taylor");
  await dialog.getByText("Save changes").click();
  await expect(page.getByText("Sam Lee Taylor")).toBeVisible();
  await page.getByLabel("Account menu").click();
  await page.getByText("Sign out").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("tbody").getByText("Catalog refresh")).toBeVisible();
});
