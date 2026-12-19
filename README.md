# Escena Guayaquil

API REST de eventos culturales de Guayaquil. Preentrega 6 de Programación Backend II: entidad eventos y lógica de negocio.

La plataforma permite consultar eventos culturales, gestionar su publicación y cancelación y administrar permisos de usuarios, organizadores y administradores. Utiliza Node.js, Express, MongoDB, Mongoose y Passport.

## Ejecución local

Requisitos: Node.js 22 o superior y MongoDB. La configuración se carga desde `.env`, con `.env.example` como plantilla.

```bash
npm ci
npm start
```

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto HTTP (predeterminado: `8080`). |
| `MONGO_URL` | URI de MongoDB. Ejemplo: `mongodb://127.0.0.1:27017/escena_guayaquil`. |
| `JWT_SECRET` | Clave privada obligatoria para firmar y verificar el JWT. |
| `JWT_EXPIRES_IN` | Vigencia del JWT (predeterminado: `1h`). |
| `NODE_ENV` | Modo de ejecución. En producción la cookie utiliza la opción `Secure`. |

`npm run dev` inicia el servidor en modo de desarrollo con recarga automática.

## Arquitectura

- **Routes:** exponen los endpoints y aplican los middlewares de autenticación y autorización.
- **Controllers:** reciben las solicitudes HTTP y devuelven las respuestas.
- **Services:** validan datos, construyen las consultas y aplican las reglas del dominio.
- **Repositories y DAO:** abstraen las operaciones sobre MongoDB.
- **Models y DTO:** definen las entidades y controlan los datos que se exponen al cliente.

## Autenticación y usuarios

El registro utiliza bcrypt y asigna por defecto el rol `user`. Passport valida las credenciales y mantiene la sesión mediante un JWT almacenado en la cookie HttpOnly `currentUser`. El rol vigente se consulta en MongoDB en cada solicitud protegida.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/health` | Público |
| GET | `/api/sessions` | Público |
| POST | `/api/sessions/register` | Público |
| POST | `/api/sessions/login` | Público |
| POST | `/api/sessions/logout` | Público |
| GET | `/api/sessions/current` | Autenticado |
| GET | `/api/users` | Admin |
| PATCH | `/api/users/:id/role` | Admin, sobre otras cuentas |

El registro recibe `first_name`, `last_name`, `email` y `password`. El login recibe `email` y `password`. Las respuestas de usuarios omiten las contraseñas. El administrador inicial se establece en la base de datos de desarrollo; los roles posteriores se administran mediante `PATCH /api/users/:id/role` con un cuerpo como `{"role":"organizer"}`.

## Modelo Event

| Campo | Tipo | Regla |
| --- | --- | --- |
| `title` | String | Obligatorio. |
| `description` | String | Obligatorio. |
| `category` | String | Obligatorio, se guarda en minúsculas. |
| `date` | Date | Obligatorio, fecha futura al crear. |
| `location` | String | Obligatorio. |
| `capacity` | Number | Entero positivo. |
| `price` | Number | Mayor o igual a cero. |
| `status` | String | `draft`, `published`, `cancelled` o `finished`. |
| `organizer` | ObjectId | Referencia al modelo User; se asigna desde la sesión. |

Mongoose registra también `createdAt` y `updatedAt`.

## Endpoints de eventos

| Método | Ruta | Acceso | Resultado |
| --- | --- | --- | --- |
| POST | `/api/events` | Organizer, admin | Crea un evento (201). |
| GET | `/api/events` | Público | Listado paginado (200). |
| GET | `/api/events/:id` | Público | Detalle del evento (200). |
| PUT | `/api/events/:id` | Organizer propietario, admin | Actualiza los datos (200). |
| PATCH | `/api/events/:id/status` | Organizer propietario, admin | Cambia el estado (200). |

Los usuarios con rol `user` pueden consultar eventos, pero no gestionarlos. El administrador puede gestionar eventos de cualquier organizador. No existe una ruta de eliminación física: la cancelación conserva el evento y su historial.

### Crear un evento

Cuerpo JSON para `POST /api/events`:

```json
{
  "title": "Taller de fotografía urbana",
  "description": "Recorrido fotográfico por el centro de Guayaquil",
  "category": "workshop",
  "date": "2027-06-28T15:00:00-05:00",
  "location": "Malecón 2000",
  "capacity": 40,
  "price": 0,
  "status": "draft"
}
```

El estado inicial es `draft` si no se envía; también se admite `published`. El valor de `organizer` siempre proviene de la sesión, nunca del cuerpo de la solicitud.

### Editar y cambiar estado

`PUT /api/events/:id` permite editar uno o varios de los campos `title`, `description`, `category`, `date`, `location`, `capacity` y `price`. No permite reasignar el organizador.

El estado se gestiona exclusivamente mediante `PATCH /api/events/:id/status`:

```json
{
  "status": "cancelled"
}
```

| Estado actual | Estados de destino |
| --- | --- |
| draft | published, cancelled |
| published | cancelled, finished |
| cancelled | Ninguno |
| finished | Ninguno |

Para publicar o cancelar, la fecha debe ser futura. Un evento publicado puede marcarse como finalizado una vez alcanzada su fecha. Los eventos cancelados o finalizados no pueden editarse ni reactivarse.

### Listado, filtros y paginación

Los parámetros de consulta se pueden combinar.

| Parámetro | Descripción |
| --- | --- |
| `status` | Estado del evento. |
| `category` | Categoría exacta, sin distinción de mayúsculas. |
| `location` | Coincidencia parcial de ubicación, sin distinción de mayúsculas. |
| `dateFrom` | Fecha inicial inclusiva, en formato ISO 8601. |
| `dateTo` | Fecha final inclusiva, en formato ISO 8601. |
| `page` | Página, desde 1 (predeterminado: 1). |
| `limit` | Resultados por página, de 1 a 100 (predeterminado: 10). |
| `sort` | Orden por `date`, `title`, `price` o `createdAt`; prefijo `-` para descendente. Predeterminado: `date`. |

Las fechas sin hora se interpretan en UTC. En `dateTo` se incluye el día completo. Los filtros por rango nunca admiten una fecha inicial posterior a la final.

```http
GET /api/events?status=published&category=workshop&page=2&limit=5&sort=date
```

Ejemplo de respuesta para una consulta sin coincidencias:

```json
{
  "status": "success",
  "data": [],
  "page": 2,
  "limit": 5,
  "total": 0,
  "totalPages": 0
}
```

Las consultas individuales, creaciones y actualizaciones devuelven el evento dentro de `payload`.

## Reglas de negocio

- Los eventos nuevos deben tener una fecha futura y todos los campos obligatorios.
- La capacidad debe ser un entero positivo y el precio no puede ser negativo.
- No se permite reducir la capacidad por debajo de las inscripciones confirmadas.
- No se pueden editar eventos cuya fecha ya pasó ni eventos cancelados o finalizados.
- El cambio de estado respeta las transiciones permitidas, sin eliminación física.
- El organizador no puede modificar eventos ajenos; el administrador sí.
- Los listados siempre tienen paginación y los parámetros se validan antes de consultar la base de datos.

## Manejo de errores

Las respuestas de error tienen el formato `{"status":"error","message":"..."}`.

| Código | Significado |
| --- | --- |
| 400 | Datos, filtros, identificador o transición inválidos. |
| 401 | Sesión inexistente o inválida. |
| 403 | Permisos insuficientes. |
| 404 | Evento o ruta inexistente. |
| 409 | Conflicto de actualización concurrente. |
| 500 | Error interno del servidor. |

## Pruebas

```bash
npm test
npm run format:check
```

Las pruebas automatizadas comprueban el modelo, las rutas HTTP, autenticación JWT, autorización, validaciones, cambios de estado y consultas con filtros. Utilizan un DAO en memoria para aislar la lógica de negocio de MongoDB. La conexión y persistencia real requieren una instancia de MongoDB configurada.

## Compatibilidad de datos

Los documentos de eventos almacenados con el esquema anterior deben ajustarse al modelo actual antes de gestionarse: sustituir el antiguo estado `active` por el estado correspondiente, completar `category` y `price`, y verificar que `description` no esté vacía. No se realizan migraciones destructivas ni cambios automáticos sobre una base de datos existente.
