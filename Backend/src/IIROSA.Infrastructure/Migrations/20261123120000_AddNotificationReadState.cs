using System;
using IIROSA.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IIROSA.Infrastructure.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261123120000_AddNotificationReadState")]
public partial class AddNotificationReadState : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "NotificationReadState",
            schema: "IIROSA",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                NotificationId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                UserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                ReadOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                UpdatedOn = table.Column<DateTime>(type: "datetime2", nullable: true),
                DeletedBy = table.Column<string>(type: "nvarchar(max)", nullable: true),
                DeletedOn = table.Column<DateTime>(type: "datetime2", nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_NotificationReadState", x => x.Id));

        migrationBuilder.CreateIndex("IX_NotificationReadState_NotificationId_UserId", "NotificationReadState", new[] { "NotificationId", "UserId" }, schema: "IIROSA", unique: true);
        migrationBuilder.CreateIndex("IX_NotificationReadState_UserId_ReadOn", "NotificationReadState", new[] { "UserId", "ReadOn" }, schema: "IIROSA");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "NotificationReadState", schema: "IIROSA");
    }
}
