const productionDb = db.getSiblingDB("BusinessTitansDB");
const backupDb = db.getSiblingDB("BTBACKUPLATEST");

const backupClients = backupDb.clients.find(); // Adjust collection name if necessary

backupClients.forEach(client => {
    productionDb.clients.updateOne(
        { _id: client._id }, // Match by ID
        { $setOnInsert: client }, // Insert only if it doesn't already exist
        { upsert: true } // Enable upsert
    );
});

print("Merge completed successfully!");
