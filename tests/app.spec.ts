import { expect, test } from "@playwright/test";

test.describe("Public pages & navigation", () => {
  test("home page renders hero and navigation links", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Welcome to My Blog" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Start Reading" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign up" })).toBeVisible();
  });

  test("login and sign-up pages render form fields", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();

    await page.goto("/auth/sign-up");
    await expect(page.getByLabel("Full Name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
  });
});

test.describe("RBAC route protection", () => {
  for (const protectedPath of [
    "/blog",
    "/create",
    "/account",
    "/admin",
  ]) {
    test(`redirects unauthenticated visitor from ${protectedPath} to login`, async ({
      page,
    }) => {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/auth\/login/);
    });
  }
});

test.describe("API-level permission enforcement", () => {
  test("rejects unauthenticated image uploads with 401", async ({
    request,
  }) => {
    const response = await request.post("/api/upload", {
      multipart: {
        file: {
          name: "test.png",
          mimeType: "image/png",
          buffer: Buffer.from("fake-image-bytes"),
        },
      },
    });
    expect(response.status()).toBe(401);
  });

  test("rejects unauthenticated admin user creation with 401", async ({
    request,
  }) => {
    const response = await request.post("/api/admin/users", {
      data: {
        name: "Unauthorized User",
        email: "unauth@example.com",
        password: "Password123!",
        role: "admin",
      },
    });
    expect(response.status()).toBe(401);
  });
});
