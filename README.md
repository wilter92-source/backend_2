# Escena Guayaquil

API REST de eventos culturales de Guayaquil. Preentrega 5 de Programación Backend II.

El registro usa bcrypt y asigna el rol `user`. Passport valida las credenciales y la sesión se mantiene con un JWT en la cookie HttpOnly `currentUser`. En cada petición protegida se consulta el rol vigente en MongoDB.

## Ejecución local

Requisitos de ejecución: Node.js 22 o superior y MongoDB. La configuración se carga desde `.env`, con `.env.example` como plantilla.

```bash
npm ci
npm start
```

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto HTTP. Valor predeterminado: `8080`. |
| `MONGO_URL` | Conexión a MongoDB. Ejemplo local: `mongodb://127.0.0.1:27017/escena_guayaquil`. |
| `JWT_SECRET` | Clave privada obligatoria para firmar y verificar el JWT. |
| `JWT_EXPIRES_IN` | Vigencia del JWT. Valor predeterminado: `1h`. |
| `NODE_ENV` | Modo de ejecución. `production` habilita la opción `Secure` de la cookie. |

## Rutas públicas

| Ruta | Descripción |
| --- | --- |
| `GET /api/health` | Estado del servidor. |
| `GET /api/sessions` | Estado del servicio de autenticación. |
| `POST /api/sessions/register` | Registro con `first_name`, `last_name`, `email` y `password`. Responde `201`. |
| `POST /api/sessions/login` | Autenticación con `email` y `password`. Responde `200` y establece la cookie. |
| `POST /api/sessions/logout` | Elimina la cookie de sesión. |
| `GET /api/events` | Listado de eventos. |
| `GET /api/events/:id` | Detalle de un evento. |

## Matriz de permisos

| Acción | Ruta | `user` | `organizer` | `admin` |
| --- | --- | --- | --- | --- |
| Consultar la sesión | `GET /api/sessions/current` | Sí | Sí | Sí |
| Consultar eventos | `GET /api/events`, `GET /api/events/:id` | Sí | Sí | Sí |
| Crear eventos | `POST /api/events` | — | Sí | Sí |
| Editar o cancelar eventos | `PUT /api/events/:id` | — | Solo propios | Cualquiera |
| Eliminar eventos | `DELETE /api/events/:id` | — | Solo propios | Cualquiera |
| Listar usuarios | `GET /api/users` | — | — | Sí |
| Cambiar roles | `PATCH /api/users/:id/role` | — | — | Solo de otras cuentas |

## Autorización

`passportCall('current')` valida la sesión y asigna el usuario autenticado a `req.user`. Después, `authorizeRoles` comprueba los roles permitidos. La edición y eliminación de eventos comprueban también quién es el propietario, con acceso para `admin` a cualquier evento.

Al crear un evento, el campo `organizer` se asigna desde la sesión. Los campos editables son `title`, `description`, `date`, `location`, `capacity` y `status`. El estado `cancelled` permite cancelar un evento.

El rol inicial `admin` se asigna directamente en la colección `users` de una base de desarrollo. Los cambios de rol posteriores se hacen mediante la ruta administrativa, con un cuerpo como `{"role":"organizer"}`. Las respuestas de usuarios omiten las contraseñas.

## Ejemplo de evento

Cuerpo JSON de `POST /api/events` para una sesión con rol `organizer` o `admin`.

```json
{
  "title": "Cine al aire libre",
  "description": "Proyección cultural en el Malecón",
  "date": "2027-01-28T23:00:00.000Z",
  "location": "Malecón 2000",
  "capacity": 40
}
```

## Casos de verificación

| Petición | Sesión o condición | Respuesta esperada |
| --- | --- | --- |
| `GET /api/sessions/current` | Sin cookie válida | `401` |
| `POST /api/events` | `user` | `403` |
| `POST /api/events` | `organizer` o `admin`, con datos válidos | `201` |
| `PUT /api/events/:id` | Organizador propietario | `200` |
| `PUT /api/events/:id` o `DELETE /api/events/:id` | Organizador ajeno | `403` |
| `PUT /api/events/:id` o `DELETE /api/events/:id` | `admin`, sobre un evento ajeno | `200` |
| `GET /api/events/:id` | Identificador inválido | `400` |
| `GET /api/events/:id` | Evento inexistente | `404` |
| `GET /api/users` | `organizer` | `403` |
| `GET /api/users` | `admin` | `200` |
| `PATCH /api/users/:id/role` | Administrador sobre su propia cuenta | `403` |
