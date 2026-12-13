using IIROSA.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IIROSA.Infrastructure.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261213120000_AddBilingualNotificationFields")]
public partial class AddBilingualNotificationFields : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "TitleAr",
            schema: "IIROSA",
            table: "NotificationsLog",
            type: "nvarchar(250)",
            maxLength: 250,
            nullable: false,
            defaultValue: "");

        migrationBuilder.AddColumn<string>(
            name: "TitleEn",
            schema: "IIROSA",
            table: "NotificationsLog",
            type: "nvarchar(250)",
            maxLength: 250,
            nullable: false,
            defaultValue: "");

        migrationBuilder.AddColumn<string>(
            name: "MessageAr",
            schema: "IIROSA",
            table: "NotificationsLog",
            type: "nvarchar(max)",
            nullable: false,
            defaultValue: "");

        migrationBuilder.AddColumn<string>(
            name: "MessageEn",
            schema: "IIROSA",
            table: "NotificationsLog",
            type: "nvarchar(max)",
            nullable: false,
            defaultValue: "");

        migrationBuilder.Sql(
            """
            UPDATE [IIROSA].[NotificationsLog]
            SET [TitleAr] = [Title],
                [TitleEn] = [Title],
                [MessageAr] = [Message],
                [MessageEn] = [Message];
            """);

        migrationBuilder.DropColumn(
            name: "Title",
            schema: "IIROSA",
            table: "NotificationsLog");

        migrationBuilder.DropColumn(
            name: "Message",
            schema: "IIROSA",
            table: "NotificationsLog");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Title",
            schema: "IIROSA",
            table: "NotificationsLog",
            type: "nvarchar(250)",
            maxLength: 250,
            nullable: false,
            defaultValue: "");

        migrationBuilder.AddColumn<string>(
            name: "Message",
            schema: "IIROSA",
            table: "NotificationsLog",
            type: "nvarchar(max)",
            nullable: false,
            defaultValue: "");

        migrationBuilder.Sql(
            """
            UPDATE [IIROSA].[NotificationsLog]
            SET [Title] = CASE WHEN NULLIF(LTRIM(RTRIM([TitleAr])), N'') IS NOT NULL THEN [TitleAr] ELSE [TitleEn] END,
                [Message] = CASE WHEN NULLIF(LTRIM(RTRIM([MessageAr])), N'') IS NOT NULL THEN [MessageAr] ELSE [MessageEn] END;
            """);

        migrationBuilder.DropColumn(
            name: "TitleAr",
            schema: "IIROSA",
            table: "NotificationsLog");

        migrationBuilder.DropColumn(
            name: "TitleEn",
            schema: "IIROSA",
            table: "NotificationsLog");

        migrationBuilder.DropColumn(
            name: "MessageAr",
            schema: "IIROSA",
            table: "NotificationsLog");

        migrationBuilder.DropColumn(
            name: "MessageEn",
            schema: "IIROSA",
            table: "NotificationsLog");
    }
}
