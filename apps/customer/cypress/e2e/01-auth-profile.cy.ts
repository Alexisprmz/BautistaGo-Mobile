describe("Cliente Web — Registro, Validaciones y Sesión (CP-C01 a CP-C02)", () => {
  it("CP-C01: Valida los campos de registro antes de enviar al backend", () => {
    cy.visit("/");
    cy.contains("Registrarme").click();

    cy.get('input[placeholder*="Juan"]').type("Ab");
    cy.get('input[placeholder*="415"]').type("12345");
    cy.get('input[placeholder="cliente@bautistago.mx"]').type("correo-invalido");
    cy.get('input[placeholder="••••••••"]').type("sololetters");

    cy.contains("Crear mi Cuenta").click();

    cy.contains("Por favor corrige los campos marcados en rojo.").should("be.visible");
    cy.contains("El teléfono debe tener exactamente 10 dígitos").should("be.visible");
    cy.contains("La contraseña debe contener al menos una letra y un número.").should("be.visible");
    cy.screenshot("CP-C01-validaciones-registro");
  });

  it("CP-C02: Mantiene la sesión activa tras recargar la página", () => {
    cy.mockCustomerApi();
    cy.intercept("POST", "**/api/auth/login", {
      statusCode: 200,
      body: {
        user: {
          id: "cust-100",
          name: "Alexis Peralta",
          email: "alexis@bautistago.mx",
          role: "CUSTOMER",
          phone: "4151234567",
        },
        accessToken: "mock-customer-access-token",
        refreshToken: "mock-customer-refresh-token",
      },
    }).as("customerLogin");

    cy.visit("/");
    cy.get('input[placeholder="cliente@bautistago.mx"]').type("alexis@bautistago.mx");
    cy.get('input[placeholder="••••••••"]').type("Bautista2026!");
    cy.contains("Entrar a BautistaGo").click();

    cy.wait("@customerLogin");
    cy.contains("Selección del Cazo").should("be.visible");

    cy.reload();
    cy.wait("@getProducts");
    cy.contains("Selección del Cazo").should("be.visible");
    cy.screenshot("CP-C02-sesion-persistente");
  });
});
