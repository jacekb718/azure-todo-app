const { TableClient, AzureNamedKeyCredential } = require("@azure/data-tables");

const accountName = process.env.AzureWebJobsStorageAccountName;
const accountKey = process.env.AzureWebJobsStorageAccountKey;
const tableName = "TodoItems";
const partitionKey = "TaskList";

module.exports = async function (context, req) {
    try {
        const credential = new AzureNamedKeyCredential(accountName, accountKey);
        const tableClient = new TableClient(
            `https://${accountName}.table.core.windows.net`,
            tableName,
            credential
        );

        try {
             await tableClient.createTable();
        } catch (error) {

        }

        switch (req.method) {
            case "GET":
                const items = tableClient.listEntities({
                    queryOptions: { filter: `PartitionKey eq '${partitionKey}'` }
                });
                const tasks = [];
                for await (const entity of items) {
                    tasks.push({ rowKey: entity.rowKey, description: entity.description });
                }
                context.res = { status: 200, body: tasks };
                break;

            case "POST":
                const description = req.body.description;
                if (!description) {
                    context.res = { status: 400, body: "Proszę podać opis zadania." };
                    return;
                }
                const newRowKey = new Date().getTime().toString();
                const entity = {
                    partitionKey: partitionKey,
                    rowKey: newRowKey,
                    description: description
                };
                await tableClient.createEntity(entity);
                context.res = { status: 201, body: { rowKey: newRowKey, description: description } };
                break;

            case "DELETE":
                const rowKeyToDelete = req.query.rowKey;
                if (!rowKeyToDelete) {
                     context.res = { status: 400, body: "Proszę podać RowKey do usunięcia." };
                     return;
                }
                await tableClient.deleteEntity(partitionKey, rowKeyToDelete);
                context.res = { status: 204 };
                break;

            default:
                context.res = { status: 405, body: "Metoda nie jest dozwolona." };
        }

    } catch (error) {
        context.res = { status: 500, body: `Błąd serwera: ${error.message}` };
    }
};