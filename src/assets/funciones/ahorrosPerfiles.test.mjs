import assert from "node:assert/strict";
import test from "node:test";
import {
    PERFIL_PRINCIPAL,
    claveCacheAhorros,
    claveEstadoAhorros,
    normalizarPerfilId,
    ordenarPerfilesAhorro,
    slugArchivoPerfil,
    validarNombrePerfilAhorro,
} from "./ahorrosPerfiles.js";

test("normalizarPerfilId conserva null para la cuenta principal y limpia ids válidos", () => {
    assert.equal(normalizarPerfilId(null), null);
    assert.equal(normalizarPerfilId(undefined), null);
    assert.equal(normalizarPerfilId(""), null);
    assert.equal(normalizarPerfilId("   "), null);
    assert.equal(normalizarPerfilId(PERFIL_PRINCIPAL), null);
    assert.equal(normalizarPerfilId(" abuela-1 "), "abuela-1");
});

test("claveCacheAhorros mantiene retrocompatibilidad con principal y separa perfiles", () => {
    assert.equal(claveCacheAhorros("uid1", 2027), "uid1_2027");
    assert.equal(claveCacheAhorros("uid1", 2027, null), "uid1_2027");
    assert.equal(claveCacheAhorros("uid1", 2027, PERFIL_PRINCIPAL), "uid1_2027");
    assert.equal(claveCacheAhorros("uid1", 2027, "abuela"), "uid1_abuela_2027");
    assert.notEqual(
        claveEstadoAhorros(2027, null),
        claveEstadoAhorros(2027, "abuela"),
    );
});

test("validarNombrePerfilAhorro rechaza vacíos, reservados y duplicados pero permite renombrar el mismo perfil", () => {
    const existentes = [
        { id: "p1", nombre: "Abuela" },
        { id: "p2", nombre: "Fondo Casa" },
    ];

    assert.equal(validarNombrePerfilAhorro("   ", existentes).valido, false);
    assert.equal(validarNombrePerfilAhorro("Mi cuenta", existentes).valido, false);
    assert.equal(validarNombrePerfilAhorro("PRINCIPAL", existentes).valido, false);
    assert.equal(validarNombrePerfilAhorro("abuela", existentes).valido, false);

    // Renombrar el mismo perfil conservando su nombre (o variando mayúsculas) sí se permite.
    assert.deepEqual(
        validarNombrePerfilAhorro("  Abuela  ", existentes, "p1"),
        { valido: true, nombre: "Abuela" },
    );

    assert.deepEqual(
        validarNombrePerfilAhorro("  Mamá  ", existentes),
        { valido: true, nombre: "Mamá" },
    );
});

test("ordenarPerfilesAhorro ordena por fecha de creación y descarta entradas sin nombre", () => {
    const lista = [
        { id: "b", nombre: "Mamá", fechaCreacion: { seconds: 200 } },
        { id: "a", nombre: "Abuela", fechaCreacion: { seconds: 100 } },
        { id: "c", nombre: "   ", fechaCreacion: { seconds: 50 } },
    ];
    assert.deepEqual(
        ordenarPerfilesAhorro(lista).map((p) => p.id),
        ["a", "b"],
    );
});

test("slugArchivoPerfil genera nombres limpios para descarga JSON", () => {
    assert.equal(slugArchivoPerfil("Abuela María"), "abuela-maria");
    assert.equal(slugArchivoPerfil("   "), "cuenta");
});
