namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

internal static class ProblemTexts
{
    public const string Conflict = "資料和現有的資料衝突，請確認後再試。";

    public const string Modified = "資料已被其他人修改，請重新整理後再試。";

    public const string Taken = "這個值已被使用。";

    public const string Invalid = "格式或值不符合規定。";

    public const string Missing = "這個欄位必填。";

    public const string Unlisted = "沒有這個欄位。";

    public const string Unstorable = "文字裡有不能存的字元。";

    public static string For(int status) => status switch
    {
        StatusCodes.Status400BadRequest => "送出的資料有誤，請檢查後再試。",
        StatusCodes.Status401Unauthorized => "請先登入。",
        StatusCodes.Status403Forbidden => "沒有權限做這個操作。",
        StatusCodes.Status404NotFound => "找不到要求的資源。",
        StatusCodes.Status405MethodNotAllowed => "不支援這個操作。",
        StatusCodes.Status409Conflict => Conflict,
        StatusCodes.Status413PayloadTooLarge => "送出的資料太大。",
        StatusCodes.Status415UnsupportedMediaType => "不支援這種資料格式。",
        StatusCodes.Status429TooManyRequests => "請求太頻繁，請稍後再試。",
        StatusCodes.Status503ServiceUnavailable => "服務暫時無法使用，請稍後再試。",
        StatusCodes.Status504GatewayTimeout => "處理時間太長，請稍後再試。",
        < StatusCodes.Status500InternalServerError => "無法處理這個請求。",
        _ => "系統發生錯誤，請稍後再試。",
    };
}
