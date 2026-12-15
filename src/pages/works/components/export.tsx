import { FileExcelOutlined } from "@ant-design/icons";
import { Button, Space } from "antd";
import * as React from "react";
import { TemplateExportButton } from "../../../components/TemplateExport/TemplateExportButton";
import { NotificationContext } from "../../../contexts/NotificationContext";
import type { IWorksList } from "../../../interfaces/works/IWorksList";
import { useWorksQuery } from "../../../queries/works";
import { getApiErrorMessage } from "../../../utils/getApiErrorMessage";

export const WorksExport = () => {
  const notificationApi = React.useContext(NotificationContext);
  const { fetchPage } = useWorksQuery();
  const [isFetching, setIsFetching] = React.useState(false);

  const handleExport = React.useCallback(async () => {
    setIsFetching(true);
    try {
      const limit = 1000;
      const works: IWorksList[] = [];
      let total = 0;
      for (let offset = 0; offset === 0 || offset < total; offset += limit) {
        const page = await fetchPage({ search: "", offset, limit });
        works.push(...page.items);
        total = page.total;
        if (page.items.length < limit) break;
      }
      const activeWorks = works.filter((work) => !work.deleted);
      const formatPrice = (work: IWorksList, category: number) => {
        const price = work.work_prices?.find(
          (item) => item.category === category,
        )?.price;
        return typeof price === "number"
          ? price.toString().replace(".", ",")
          : "";
      };
      const exportedData = activeWorks.map((work) => ({
        id: work.work_id ?? "",
        name: work.name ?? "",
        category: work.category?.name ?? "",
        measurement_unit: work.measurement_unit?.name ?? "",
        price1: formatPrice(work, 1),
        price2: formatPrice(work, 2),
        price3: formatPrice(work, 3),
        price4: formatPrice(work, 4),
      }));

      if (!exportedData.length) return;

      const headers = [
        "id",
        "Наименование",
        "Категория",
        "Единица измерения",
        "Цена 1",
        "Цена 2",
        "Цена 3",
        "Цена 4",
      ].join(";");
      const rows = exportedData
        .map((row) =>
          [
            row.id,
            row.name,
            row.category,
            row.measurement_unit,
            row.price1,
            row.price2,
            row.price3,
            row.price4,
          ]
            .map((value) => `"${String(value).replace(/"/g, '""')}"`)
            .join(";"),
        )
        .join("\r\n");
      const csvContent = "\uFEFF" + headers + "\r\n" + rows;
      const blob = new Blob([csvContent], {
        type: "text/csv;charset=utf-8;",
      });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", "works.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      notificationApi?.error({
        message: "Не удалось загрузить работы для экспорта",
        description: getApiErrorMessage(error, "Попробуйте ещё раз"),
        placement: "bottomRight",
      });
    } finally {
      setIsFetching(false);
    }
  }, [fetchPage, notificationApi]);

  return (
    <Space>
      <Button
        icon={<FileExcelOutlined />}
        onClick={handleExport}
        loading={isFetching}
      >
        Экспорт CSV
      </Button>
      <TemplateExportButton
        templateType="work_types"
        title="Виды работ"
        parameters={{}}
      />
    </Space>
  );
};
