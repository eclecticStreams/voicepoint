export default function PermissionPicker({ perms, selected = [] }: { perms: { key: string; group_name: string; description: string }[]; selected?: string[] }) {
  const groups = [...new Set(perms.map((p) => p.group_name))];
  return (
    <div>
      {groups.map((g) => (
        <fieldset key={g} style={{ margin: "8px 0" }}>
          <legend>{g}</legend>
          {perms.filter((p) => p.group_name === g).map((p) => (
            <label key={p.key} style={{ display: "block" }}>
              <input type="checkbox" name="perm" value={p.key} defaultChecked={selected.includes(p.key)} /> {p.description}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}
