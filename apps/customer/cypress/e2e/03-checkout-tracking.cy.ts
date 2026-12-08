describe("Cliente Web — Checkout con Dirección Editable y Rastreo (CP-C06 a CP-C08)", () => {
  const authPayload = JSON.stringify({
    user: {
      id: "cust-100",
      name: "Alexis Peralta",
      email: "alexis@bautistago.mx",
      role: "CUSTOMER",
      phone: "4151234567",
    },
    tokens: {
      accessToken: "mock-customer-access-token",
      refreshToken: "mock-customer-refresh-token",
    },
  });

  it("CP-C06 y CP-C07: Valida dirección en checkout, crea orden en cocina y oculta el mapa hasta reparto", () => {
    cy.mockCustomerApi({ activeOrderStatus: "PENDING_KITCHEN" });
    cy.intercept("https://nominatim.openstreetmap.org/**", {
      statusCode: 200,
      body: [{ lat: "20.9145", lon: "-100.7452" }],
    });
    cy.intercept("POST", "**/api/orders", (req) => {
      req.reply({
        statusCode: 201,
        body: {
          id: "ord-new-1",
          orderNumber: "BG-777",
          orderType: "DELIVERY",
          customerId: "cust-100",
          deliveryAddress: req.body.deliveryAddress,
          deliveryLat: req.body.deliveryLat,
          deliveryLng: req.body.deliveryLng,
          status: "PENDING_KITCHEN",
          items: [
            {
              productId: "prod-gordita",
              quantity: 1,
              unitPriceSnapshot: 30,
              subtotal: 30,
              notes: "",
              pricingTypeSnapshot: "BY_PIECE",
            },
          ],
          subtotal: 30,
          deliveryFee: 25,
          total: 55,
          driverId: null,
          version: 1,
          createdAt: new Date().toISOString(),
        },
      });
    }).as("createOrder");

    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("bautistago-customer-auth", authPayload);
        win.localStorage.removeItem("bautistago-customer-address");
      },
    });

    cy.wait("@getProducts");
    cy.contains("+ Agregar").first().click();
    cy.contains("Agregar 1 pz").click();
    cy.contains("Ver pedido").click();

    cy.contains("DIRECCIÓN DE ENTREGA A DOMICILIO").should("be.visible");
    cy.contains("25 - 35 min").should("not.exist");

    // Intento sin dirección muestra validación
    cy.contains("Confirmar Pedido BautistaGo").click();
    cy.contains("Ingresa tu dirección de entrega completa").should("be.visible");

    // Ingresar dirección real y confirmar
    cy.get('textarea[placeholder*="Calle Hidalgo"], input[placeholder*="Calle Hidalgo"]')
      .first()
      .type("Calle Hidalgo #45, Centro, San Miguel de Allende");
    cy.contains("Confirmar Pedido BautistaGo").click();

    cy.wait("@createOrder")
      .its("request.body.deliveryAddress")
      .should("include", "Calle Hidalgo #45");

    // En rastreo inicial: en cocina, sin tarjeta de repartidor ni mapa visible aún
    cy.contains("Tu pedido está en cocina").should("be.visible");
    cy.contains("Preparando en cocina").should("be.visible");
    cy.get('iframe[title="BautistaGo Ruta de Entrega"]').should("not.exist");
    cy.screenshot("CP-C06-C07-checkout-y-en-cocina");
  });

  it("CP-C08: Muestra el mapa y tarjeta de repartidor cuando la orden pasa a OUT_FOR_DELIVERY", () => {
    cy.mockCustomerApi({ activeOrderStatus: "OUT_FOR_DELIVERY" });
    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("bautistago-customer-auth", authPayload);
      },
    });

    cy.wait("@getProducts");
    cy.contains("Rastreo").click();
    cy.wait("@getMyHistory");

    cy.contains("¡Tu pedido va en camino calientito!").should("be.visible");
    cy.contains("Repartidor BautistaGo").should("be.visible");
    cy.get('iframe[title="BautistaGo Ruta de Entrega"]').should("exist");
    cy.screenshot("CP-C08-rastreo-en-reparto-mapa");
  });
});
