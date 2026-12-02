# ALMA · piezas de vitrofusión

Tienda online hecha con Next.js, Tailwind CSS y Neon Postgres. La compra se confirma por WhatsApp; el sitio registra el pedido, reserva el stock y abre WhatsApp con el detalle listo para enviar.

## Iniciar el proyecto

Requiere Node.js 20.9 o superior.

1. Instalá dependencias: `npm install`
2. Completá `.env.local` con la conexión a Neon y las variables de acceso.
3. Iniciá el sitio: `npm run dev`
4. Abrí `http://localhost:3000`
5. Ingresá al panel desde `http://localhost:3000/admin`

El RAR de entrega incluye `.env.local` con la conexión y los accesos que compartiste para dejarlo listo al abrirlo en Antigravity. Mantené ese archivo privado; Git lo excluye del control de versiones.

La primera llamada al servidor crea las tablas `products`, `orders` y `order_items` en la base PostgreSQL indicada por `DATABASE_URL`. También se incluye el SQL equivalente en `database/schema.sql`.

## Acceso inicial

- Usuario: `administrador`
- Contraseña: `admin1234`

El usuario y la contraseña se leen desde `ADMIN_USERNAME` y `ADMIN_PASSWORD`. Cambialos antes de publicar el sitio. `ADMIN_SESSION_SECRET` debe ser una clave aleatoria de al menos 32 caracteres.

## Variables de entorno

```env
DATABASE_URL=postgresql://...
ADMIN_USERNAME=administrador
ADMIN_PASSWORD=...
ADMIN_SESSION_SECRET=...
NEXT_PUBLIC_WHATSAPP_NUMBER=3815729055
```

`DATABASE_URL` usa la conexión PostgreSQL directa de Neon. La ruta REST de Neon no se usa en este proyecto.

## Tienda y panel

- Catálogo filtrable por categoría y búsqueda.
- Menú hamburguesa y carrito persistido en el navegador.
- Carga, edición, publicación y eliminación de productos.
- Campos de nombre, subtítulo, descripción, categoría, precio, stock, foto y destacado.
- Carga de imágenes JPG, PNG, WebP o AVIF de hasta 3 MB. Las imágenes quedan guardadas en Neon como datos de imagen.
- Registro de pedidos con datos de contacto, detalle y total.
- Al crear un pedido, el stock se reserva en una única consulta de base de datos. Si el cliente no completa la conversación, se puede cancelar desde el panel y el stock vuelve automáticamente.
- Las imágenes del hero y las referencias del editor son visuales generados para la identidad. No representan el inventario real; reemplazalas por fotos de tus piezas antes de publicarlas.

## Comandos

- `npm run dev`: desarrollo
- `npm run build`: compilación de producción
- `npm start`: servidor de producción
- `npm run typecheck`: comprobación de tipos TypeScript

## Publicación

En el proveedor de hosting configurá las mismas variables de entorno del servidor. El sitio necesita un runtime Node.js y una base Neon accesible desde el hosting. No publiques `.env.local` en repositorios públicos.
