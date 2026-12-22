import { useState } from "react";
import { customBox, formBox, msgBox } from "../shell/MessageBox";
import { badAddress } from "../../lib/mail";
import { Icon, cls } from "../../lib/ui";
import { useMail, type Contact } from "../../store/mail";

/** Asks for a new contact and adds it. */
export async function newContact() {
  const v = await formBox("Enter name and e-mail information about this contact here.", "New Contact", [
    ["Name:", ""],
    ["E-Mail Address:", ""],
  ]);
  if (!v) return;
  const [name = "", email = ""] = v.map((x) => x.trim());
  if (!email || badAddress(email))
    return msgBox("Enter a valid e-mail address for this contact.", { title: "Address Book", kind: "error" });
  const { contacts, setContacts } = useMail.getState();
  setContacts([...contacts, { name: name || email, email }].sort((a, b) => a.name.localeCompare(b.name)));
}

/** The Address Book. With `pick`, resolves with the address chosen. */
export async function addressBook(pick = false) {
  let chosen: Contact | undefined;
  const answer = await customBox({
    title: pick ? "Select Recipients" : "Address Book - Main Identity",
    className: "address-book",
    body: <Contacts choose={(c) => (chosen = c)} />,
    buttons: pick ? ["OK", "Cancel"] : ["Close"],
  });
  return answer === "OK" ? chosen?.email : undefined;
}

function Contacts({ choose }: { choose: (c?: Contact) => void }) {
  const { contacts, setContacts } = useMail();
  const [selected, setSelected] = useState<Contact>();
  const select = (c?: Contact) => {
    setSelected(c);
    choose(c);
  };
  return (
    <div>
      <div className="address-buttons">
        <button type="button" onClick={() => void newContact()}>
          New Contact...
        </button>
        <button
          type="button"
          disabled={!selected}
          onClick={() => {
            setContacts(contacts.filter((c) => c !== selected));
            select();
          }}
        >
          Delete
        </button>
      </div>
      <div className="list-view">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>E-Mail Address</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((c) => (
              <tr key={c.email + c.name} className={cls(c === selected && "highlighted")} onClick={() => select(c)}>
                <td>
                  <Icon name="user-ball" /> {c.name}
                </td>
                <td>{c.email}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
