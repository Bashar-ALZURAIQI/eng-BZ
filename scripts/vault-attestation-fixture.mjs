// Only called by integration harnesses after they verify the unlinked
// native loopback runtime. Never replaces an existing processing key.
export function provisionSyntheticVaultKey(sql) {
  return provisionSyntheticSecret(sql, "eng_bz_vault_processing_v1");
}

export function provisionSyntheticContactKey(sql) {
  return provisionSyntheticSecret(sql, "eng_bz_contact_intake_v1");
}

export function provisionSyntheticGitHubKey(sql) {
  return provisionSyntheticSecret(sql, "eng_bz_github_evidence_v1");
}

function provisionSyntheticSecret(sql, name) {
  const [id, value] = sql(`
    with generated as materialized (
      select encode(extensions.gen_random_bytes(32), 'hex') as value
    )
    select vault.create_secret(value, '${name}')::text
      || ':' || value from generated;
  `).split(":");
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f]{64}$/.test(value))
    throw new Error("Synthetic Vault secret provisioning failed");
  return {
    value,
    [Symbol.dispose]() {
      sql(`delete from vault.secrets where id = '${id}';`);
    },
  };
}
