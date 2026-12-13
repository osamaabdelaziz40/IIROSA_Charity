using System.Runtime.CompilerServices;
using Framework.Core;
using Microsoft.OpenApi.Models;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace IIROSA.Api.Swagger;

/// <summary>
/// Re-declares 2xx JSON response schemas as <c>ApiResponse&lt;T&gt;</c> so the published Swagger
/// contract matches what <c>ApiResponseWrapperFilter</c> actually puts on the wire.
/// </summary>
/// <remarks>
/// The wrapper filter is applied at runtime, after Swashbuckle has read the action's declared
/// return type — without this filter the docs would promise bare DTOs and lie. Actions already
/// declared as <c>ApiResponse</c> (FamiliesController guardian-change, Auth) are left as-is.
/// </remarks>
public sealed class ApiResponseSchemaFilter : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        foreach (var apiResponse in context.ApiDescription.SupportedResponseTypes)
        {
            if (apiResponse.StatusCode is < 200 or >= 300)
            {
                continue;
            }

            var declared = apiResponse.Type;
            if (declared is null || declared == typeof(void) || IsApiResponse(declared))
            {
                continue;
            }

            if (!operation.Responses.TryGetValue(apiResponse.StatusCode.ToString(), out var response))
            {
                continue;
            }

            foreach (var content in response.Content)
            {
                if (!content.Key.Contains("json", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                // Tuples (e.g. ActionResult<(IEnumerable<T> Items, int TotalCount)>) have no useful
                // schema id and their runtime body is an anonymous projection anyway — document
                // them with the non-generic envelope whose value is unconstrained.
                var wrappedType = IsTuple(declared)
                    ? typeof(ApiResponse)
                    : typeof(ApiResponse<>).MakeGenericType(declared);

                content.Value.Schema = context.SchemaGenerator.GenerateSchema(wrappedType, context.SchemaRepository);
            }
        }
    }

    private static bool IsApiResponse(Type type) =>
        type == typeof(ApiResponse)
        || (type.IsGenericType && type.GetGenericTypeDefinition() == typeof(ApiResponse<>));

    private static bool IsTuple(Type type) =>
        type.IsValueType
        && (type.Name.StartsWith("ValueTuple", StringComparison.Ordinal)
            || typeof(ITuple).IsAssignableFrom(type));
}
