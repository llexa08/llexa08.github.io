<?php
/**
 * Endpoint para guardar una nueva solicitud de constancia en copaci_db.
 */
require_once '../config/database.php';

// Leer datos enviados desde JavaScript
$datos = leer_json();
if (!$datos || empty($datos['nombre']) || empty($datos['direccion']) || empty($datos['motivo'])) {
    responder_json(false, ['mensaje' => 'Faltan datos obligatorios para la constancia.']);
}

// Generar folio único anual con prefijo CR
$folio = 'CR-' . date('Y') . '-' . rand(1000, 9999);

try {
    // Obtener o crear el ID del usuario solicitante en MySQL
    $uid = obtener_uid($conexion, $datos);

    // Insertar el registro en la tabla constancias
    $sql = $conexion->prepare(
        "INSERT INTO constancias (folio, usuario_id, nombre, direccion, telefono, motivo, tiempo_residencia, estatus)
         VALUES (:folio, :uid, :nombre, :direccion, :telefono, :motivo, :tiempo, 'Pendiente')"
    );
    $sql->execute([
        ':folio'     => $folio,
        ':uid'       => $uid,
        ':nombre'    => trim($datos['nombre']),
        ':direccion' => trim($datos['direccion']),
        ':telefono'  => trim($datos['telefono'] ?? ''),
        ':motivo'    => trim($datos['motivo']),
        ':tiempo'    => trim($datos['tiempoResidencia'] ?? '')
    ]);

    responder_json(true, ['folio' => $folio, 'uid' => $uid]);
} catch (PDOException $error) {
    responder_json(false, ['mensaje' => 'Error al guardar: ' . $error->getMessage()]);
}
?>
