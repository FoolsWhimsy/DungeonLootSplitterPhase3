// Source of truth for items
let loot = [];
let partySize = 1;

const STORAGE_KEY = "lootSplitterState";


// Rounds to cents to maintain accuracy and prevent drift
function toCents(amount) {
    return Math.round(amount * 100);
}

// Rounds to two decimal places
function formatMoney(amount) {
    return amount.toFixed(2);
}

// Error handling message
function setMessage(element, text, isError) {
    element.textContent = text;
    element.classList.toggle("error", Boolean(isError));
    element.classList.toggle("success", !isError && text !== "");
}

// Returns party size from the HTML. Returns null if encountering invalid values.
function getPartySize() {
    const read = document.getElementById("partySize").value.trim();
    if (read === "") {
        return null;
    }
    const size = Number(read);
    if (!Number.isInteger(size) || size < 1) {
        return null;
    }
    return size;
}

// Returns number of loot from the HTML. Returns null if encountering invalid values.
function getQuantity() {
    const read = document.getElementById("lootQuantity").value.trim();
    if (read === "") {
        return null;
    }
    const qty = Number(read);
    if (!Number.isInteger(qty) || qty < 1) {
        return null;
    }
    return qty;
}

// Creates a snapshot save of the loot and partySize variables.
function saveState() {
    const state = {loot: loot, partySize: partySize};
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
        // Failsafe in case of disabled or full storage.
    }
}

// Error handling/verification if an item is valid.
function isValidLoot(item) {
    if (typeof item !== "object" || item === null) {
        return false;
    }
    if (typeof item.name !== "string" || item.name.trim() === "") {
        return false;
    }
    if (typeof item.value !== "number" || !Number.isFinite(item.value) || item.value < 0) {
        return false;
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return false;
    }
    return true;

}

// Reads storage and runs once the state is correctly verified.
function restoreState() {
    let saved;
    try {
        saved = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
        return; // storage unavailable
    }

    if (saved === null) {
        return; // nothing to restore
    }

    let parsed;
    try {
        parsed = JSON.parse(saved);
    } catch (error) {
        return; // messed up string
    }

    if (typeof parsed !== "object" || parsed === null || !Array.isArray(parsed.loot)) {
        return; // messed up parsed
    }

    // Rebuild array to discard bad entries while retaining valid entries
    const restoredLoot = [];
    for (let i = 0; i < parsed.loot.length; i++) {
        const item = parsed.loot[i];
        if (isValidLoot(item)) {
            restoredLoot.push({
                name: item.name.trim(),
                value: toCents(item.value) / 100,
                quantity: item.quantity

            });
        }
    }
    loot = restoredLoot;

    if (Number.isInteger(parsed.partySize) && parsed.partySize >= 1) {
        partySize = parsed.partySize;
    }

    // Field shows state
    document.getElementById("partySize").value = String(partySize);
}

// Add Loot, now including validation before loot.push
function addLoot() {
    const nameInput = document.getElementById("lootName");
    const valueInput = document.getElementById("lootValue");
    const quantityInput = document.getElementById("lootQuantity");
    const message = document.getElementById("lootMessage");

    const name = nameInput.value.trim();
    const rawValue = valueInput.value.trim();

    if (name === "") {
        setMessage(message, "Enter a loot name before adding the item.", true);
        nameInput.focus();
        return;
    }
    if (rawValue === "") {
        setMessage(message, "Enter a loot value. For example: 5.50.", true);
        valueInput.focus();
        return;
    }

    const value = Number(rawValue);
    if (!Number.isFinite(value)) {
        setMessage(message, "\"" + rawValue + "\" is not a valid number. Use digits only. For example: 5.50.", true);
        valueInput.focus();
        return;
    }
    if (value < 0) {
        setMessage(message, "Loot value cannot be negative. Enter 0 or more.", true);
        valueInput.focus();
        return;
    }

    const quantity = getQuantity();
    if (quantity === null) {
        setMessage(message, "Enter a whole quantity of 1 or more.", true);
        quantityInput.focus();
        return;
    }

    const valueCents = toCents(value);
    loot.push({name: name, value: valueCents/100, quantity: quantity });

    // Valid mutation. Persist -> Render -> Clear form
    saveState();
    updateUI();

    nameInput.value = "";
    valueInput.value = "";
    quantityInput.value = "1";
    nameInput.focus();

    setMessage (message, "Added " + quantity + "x " + name + " at " + "$" +
    formatMoney(valueCents / 100) + " each (" + "$" +
    formatMoney(valueCents * quantity / 100) + " total).", false);
}

// Remove loot
function removeLoot(index) {
    if (index < 0 || index >= loot.length) {
        return;
    }

    const removed = loot.splice(index, 1)[0];

    saveState();
    updateUI();

    setMessage(document.getElementById("lootMessage"), "Removed " + removed.name + ".", false);

    const nextIndex = Math.min(index, loot.length - 1);
    const nextBtn = nextIndex >= 0
        ? document.getElementById("removeLoot" + nextIndex)
        : null;

    if (nextBtn !== null) {
        nextBtn.focus();
    } else {
        document.getElementById("lootName").focus();
    }
}

// Resets loot array
function resetAll() {
    loot = [];
    partySize = 1;
    document.getElementById("partySize").value = "1";

    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
        // Storage is unavailable
    }

    updateUI();
    setMessage(document.getElementById("lootMessage"), "", false);
}

// Event handlers. Valid size updates saved state while invalid ones updates only the display so
// the last valid value stays after a reload.
function handlePartySizeInput() {
    const size = getPartySize();
    if (size !== null) {
        partySize = size;
        saveState();
    }
    updateUI();
}

function handleLootEnter(event){
    if (event.key === "Enter") {
        event.preventDefault();
        addLoot();
    }
}

// Reads state and writes DOM without mutating
function updateUI() {
    const totalEl = document.getElementById("lootTotal");
    const splitTotalEl = document.getElementById("splitTotal");
    const splitBtn = document.getElementById("splitLoot");
    const lootListTotal = document.getElementById("lootListTotal");
    const splitResults = document.getElementById("splitResults");
    const lootTable = document.getElementById("lootTable");
    const perMemberEl = document.getElementById("perMember");
    const empty = document.getElementById("emptyLoot");
    const message = document.getElementById("splitMessage");
    const lootRows = document.getElementById("lootRows");
    const party = getPartySize();

    // 1. Calculate totals via conversion into cents
    let totalValue = 0;
    for (let i= 0; i < loot.length; i++) {
        totalValue += loot[i].value * loot[i].quantity;
    }
    const totalCents = Math.round(totalValue * 100);
    const total = totalCents / 100;

    totalEl.textContent = formatMoney(total);
    splitTotalEl.textContent = formatMoney(total);

    // 2. Render loot list
    lootRows.innerHTML = "";

    for (let i = 0; i < loot.length; i++) {
        const row = document.createElement("div");
        row.className = "loot-row";

        const nameCell = document.createElement("div");
        nameCell.className = "loot-cell";
        nameCell.textContent = loot[i].name;

        const valueCell = document.createElement("div");
        valueCell.className = "loot-cell";
        valueCell.textContent = formatMoney(loot[i].value);

        const quantityCell = document.createElement("div");
        quantityCell.className = "loot-cell";
        quantityCell.textContent = String(loot[i].quantity);

        const actionCell = document.createElement("div");
        actionCell.className = "loot-cell";

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "btn";
        removeBtn.id = "removeLoot" + i;
        removeBtn.textContent = "Remove";
        removeBtn.setAttribute("aria-label", "Remove " + loot[i].name + " from the loot list");

        // variable i is block scoped so this captures the row instead of the final value of i

        removeBtn.addEventListener("click", function() {
            removeLoot(i);
        });

        actionCell.appendChild(removeBtn);

        row.appendChild(nameCell);
        row.appendChild(valueCell);
        row.appendChild(quantityCell);
        row.appendChild(actionCell);

        lootRows.appendChild(row);
    }

    // 3. Calculate the split
    const canSplit = party !== null && loot.length > 0;

    if (canSplit) {
        const perMember = totalCents / party / 100;
        perMemberEl.textContent = formatMoney(perMember);
        setMessage (message, "Split $" + formatMoney(total) + " among " + party +
        (party === 1 ? " member: $" : " members: $") + formatMoney(perMember) + " each.", false
        );
    } else {
        perMemberEl.textContent = "0.00";

        if (loot.length > 0) {
            setMessage(message, "Enter a whole number of party members, 1 or more, to split the loot.", true);
        } else {
            setMessage(message, "", false);
        }
    }

    // 4. Enable/disable the Split button as a status
    splitBtn.disabled = !canSplit;

    // 5. Enable/disable visibility off of empty list
    if (loot.length > 0) {
        empty.classList.add("hidden");
        lootTable.classList.remove("hidden");
        lootListTotal.classList.remove("hidden");
    } else {
        empty.classList.remove("hidden");
        lootTable.classList.add("hidden");
        lootListTotal.classList.add("hidden");
    }

    splitResults.classList.toggle("hidden", !canSplit);

}

// Events. Triggers off of event listeners
document.getElementById("addLoot").addEventListener("click", addLoot);
document.getElementById("splitLoot").addEventListener("click", updateUI);
document.getElementById("resetAll").addEventListener("click", resetAll);
document.getElementById("partySize").addEventListener("input", handlePartySizeInput);

document.getElementById("lootName").addEventListener("keydown", handleLootEnter);
document.getElementById("lootValue").addEventListener("keydown", handleLootEnter);
document.getElementById("lootQuantity").addEventListener("keydown", handleLootEnter);

// Lifecycle: Restore -> Render
restoreState();
updateUI();
