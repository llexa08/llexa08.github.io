<?php
/**
 * Endpoint para actualizar el estatus y observaciones de una constancia.
 */
require_once '../config/database.php';

$datos = leer_json();
if (!$datos || empty($datos['folio']) || empty($datos['estatus'])) {
    responder_json(false, ['mensaje' => 'Datos incompletos para actualizar.']);
}

try {
    $sql = $conexion->prepare(
        "UPDATE constancias SET estatus = :estatus, observaciones = :obs WHERE folio = :folio"
    );
    $sql->execute([
        ':estatus' => $datos['estatus'],
        ':obs'     => $datos['observaciones'] ?? '',
        ':folio'   => $datos['folio']
    ]);

    responder_json(true);
} catch (PDOException $error) {
    responder_json(false, ['mensaje' => 'Error al actualizar: ' . $error->getMessage()]);
}
?>
