using Framework.Core;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace IIROSA.Api.Filters;

/// <summary>
/// Envelopes every successful JSON action result in the Framework.Core <c>ApiResponse</c>
/// contract (<c>{ success, message, value, modelStateErrors, confirm }</c>) — the API-response
/// rule in architecture.md, enforced in one place instead of per-action.
/// </summary>
/// <remarks>
/// Why a filter and not per-action signatures: the API ships ~450 actions across 27 controllers,
/// mostly copied legacy code returning bare DTOs. Wrapping centrally keeps controllers free of
/// envelope plumbing, covers future controllers automatically, and guarantees no endpoint is
/// missed. The generic <see cref="ApiResponse{T}"/> cannot be used here because T is a
/// compile-time concern — the serialized shape is identical, and Swagger documents the closed
/// generic via <c>ApiResponseSchemaFilter</c>.
/// <para>
/// Rules:
/// <list type="bullet">
/// <item><b>2xx ObjectResult</b> with a non-null value → wrapped as <c>{ success: true, value }</c>.</item>
/// <item>Bodies that are already <see cref="ApiResponse"/> / <see cref="ApiResponse{T}"/> (Auth
/// login failures, FamiliesController guardian-change) pass through untouched — no double wrap.</item>
/// <item><b>Non-2xx</b> bodies (controller catch blocks, ProblemDetails validation, ExceptionMiddleware's
/// ErrorResponse) keep their existing contract — the SPA flags form fields off <c>errors</c> and
/// routes 500s off <c>traceId</c>, so reshaping them would break screens.</item>
/// <item>File results, empty/no-content and bare status results carry no JSON body and are skipped.</item>
/// </list>
/// </para>
/// </remarks>
public sealed class ApiResponseWrapperFilter : IResultFilter
{
    public void OnResultExecuting(ResultExecutingContext context)
    {
        if (context.Result is not ObjectResult { Value: { } value } objectResult)
        {
            return;
        }

        // Ok() sets 200; a bare ObjectResult defaults to 200. Anything outside 2xx is an error
        // contract owned by the caller, not this envelope.
        var status = objectResult.StatusCode ?? StatusCodes.Status200OK;
        if (status is < StatusCodes.Status200OK or >= StatusCodes.Status300MultipleChoices)
        {
            return;
        }

        if (IsApiResponse(value))
        {
            return;
        }

        objectResult.Value = new ApiResponse { Value = value };
        objectResult.DeclaredType = typeof(ApiResponse);
    }

    public void OnResultExecuted(ResultExecutedContext context)
    {
        // Nothing to do after the result has executed.
    }

    /// <summary>
    /// Detects both the non-generic and the closed-generic ApiResponse, so an endpoint that
    /// already speaks the contract is never wrapped twice.
    /// </summary>
    private static bool IsApiResponse(object value) =>
        value is ApiResponse
        || (value.GetType().IsGenericType
            && value.GetType().GetGenericTypeDefinition() == typeof(ApiResponse<>));
}
