export class LastActiveAdminError extends Error {
    constructor() {
        super("At least one active admin must remain.");
        this.name = "LastActiveAdminError";
    }
}
