<?php
/**
 * Conexión a la base de datos COPACI en XAMPP (PDO) y funciones auxiliares.
 */

// Parámetros de conexión local en XAMPP
$servidor = 'localhost';
$base     = 'copaci_db';
$usuario  = 'root';
$clave    = '';

try {
    // Instancia PDO con manejo de errores por excepciones y codificación UTF-8
    $conexion = new PDO(
        "mysql:host=$servidor;dbname=$base;charset=utf8mb4",
        $usuario,
        $clave,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
} catch (PDOException $error) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['exito' => false, 'mensaje' => 'Error de conexión: ' . $error->getMessage()]);
    exit;
}

/**
 * Envía una respuesta JSON estándar y termina la ejecución.
 */
function responder_json($exito, $extra = []) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array_merge(['exito' => $exito], $extra));
    exit;
}

/**
 * Lee y decodifica el cuerpo JSON enviado por fetch().
 */
function leer_json() {
    $cuerpo = file_get_contents('php://input');
    return json_decode($cuerpo, true);
}

/**
 * Obtiene el ID numérico de usuario en MySQL a partir del correo o lo registra si es nuevo.
 */
function obtener_uid($conexion, $datos) {
    $correo = isset($datos['correo']) ? strtolower(trim($datos['correo'])) : '';
    if ($correo === '') {
        return 1; // Respaldo al usuario base si no se envió correo
    }

    // Buscar usuario existente por correo
    $consulta = $conexion->prepare("SELECT id FROM usuarios WHERE correo = :correo LIMIT 1");
    $consulta->execute([':correo' => $correo]);
    $fila = $consulta->fetch(PDO::FETCH_ASSOC);
    if ($fila) {
        return (int)$fila['id'];
    }

    // Registrar al ciudadano en MySQL para mantener integridad referencial
    $nombre = isset($datos['nombre_usuario']) && $datos['nombre_usuario'] !== ''
        ? trim($datos['nombre_usuario'])
        : ($datos['nombre'] ?? 'Vecino COPACI');
    $direccion = $datos['direccion'] ?? 'Granjas Guadalupe';

    $insertar = $conexion->prepare(
        "INSERT INTO usuarios (nombre, direccion, correo, rol, password_hash)
         VALUES (:nombre, :direccion, :correo, 'vecino', 'registro_portal')"
    );
    $insertar->execute([
        ':nombre'    => $nombre,
        ':direccion' => $direccion,
        ':correo'    => $correo
    ]);

    return (int)$conexion->lastInsertId();
}
?>
