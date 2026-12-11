import * as React from "react";
import {
  Breadcrumb,
  Card,
  Layout,
  Select,
  Space,
  Spin,
  Typography,
} from "antd";
import Title from "antd/es/typography/Title";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { isMobile } from "../../utils/isMobile";
import { EditableObjectDialog } from "../../components/ActionDialogs/EditableObjectDialog/EditableObjectDialog";
import { DeleteObjectDialog } from "../../components/ActionDialogs/DeleteObjectDialog";
import { getCurrentRole } from "../../store/modules/auth";
import { RoleId } from "../../interfaces/roles/IRole";
import { useUsersMap } from "../../queries/users";
import { Projects } from "./projects/projects.page";
import { ObjectPlaces } from "./ObjectPlaces";
import {
  useDeleteObjectMutation,
  useObjectQuery,
  useUpdateObjectMutation,
} from "../../queries/objects";
import { NotificationContext } from "../../contexts/NotificationContext";
import { useContext, useMemo } from "react";
import { useObjectStatuses } from "../../queries/objectStatuses";
import { ObjectStatusId } from "../../interfaces/objectStatuses/IObjectStatus";
import { useCitiesMap } from "../../queries/cities";
import { MapViewer } from "../../components/Map/MapViewer";
import dayjs from "dayjs";
import { dateFormat } from "../../utils/dateConverter";
import "./object.less";
const { Text } = Typography;

const ObjectPage = () => {
  const { Content } = Layout;
  const routeParams = useParams();
  const navigate = useNavigate();
  const { usersMap } = useUsersMap();
  const { statusMap: objectStatusesMap, statusOptions } = useObjectStatuses();
  const notificationApi = useContext(NotificationContext);
  const objectId = routeParams.objectId;
  const {
    data: objectData,
    isPending,
    isFetching,
  } = useObjectQuery(objectId, {
    enabled: Boolean(objectId),
  });
  const { mutateAsync: deleteObjectMutation } = useDeleteObjectMutation();
  const updateObjectMutation = useUpdateObjectMutation();
  const currentRole = useSelector(getCurrentRole);

  const isLoaded = useMemo(
    () => Boolean(objectData && objectId === objectData.object_id),
    [objectData, objectId],
  );

  const { citiesMap } = useCitiesMap();

  const handleDelete = React.useCallback(async () => {
    if (!objectData?.object_id) return;
    try {
      await deleteObjectMutation(objectData.object_id);
      notificationApi?.success({
        message: "Успешно",
        description: "Объект удалён",
        placement: "bottomRight",
        duration: 2,
      });
      navigate("/objects");
    } catch (error) {
      const description =
        error instanceof Error
          ? error.message
          : "Возникла ошибка при удалении объекта";
      notificationApi?.error({
        message: "Ошибка",
        description,
        placement: "bottomRight",
        duration: 2,
      });
    }
  }, [deleteObjectMutation, notificationApi, objectData, navigate]);

  const hasCoordinates = objectData?.ltd && objectData?.lng;

  const handleStatusChange = React.useCallback(
    async (status: ObjectStatusId) => {
      if (!objectData?.object_id || status === objectData.status) return;

      const {
        object_id: _objectId,
        created_at: _createdAt,
        created_by: _createdBy,
        deleted: _deleted,
        ...payload
      } = objectData;
      try {
        await updateObjectMutation.mutateAsync({
          objectId: objectData.object_id,
          payload: { ...payload, status },
        });
        notificationApi?.success({
          message: "Успешно",
          description: "Статус объекта изменён",
          placement: "bottomRight",
          duration: 2,
        });
      } catch (error) {
        notificationApi?.error({
          message: "Ошибка",
          description:
            error instanceof Error
              ? error.message
              : "Не удалось изменить статус объекта",
          placement: "bottomRight",
          duration: 2,
        });
      }
    },
    [objectData, updateObjectMutation, notificationApi],
  );

  return (
    <>
      <Breadcrumb
        className="breadcrumb"
        items={[
          { title: <Link to="/home">Главная</Link> },
          {
            title: <Link to="/objects">Объекты</Link>,
          },
          { title: objectData?.name },
        ]}
      />
      {isLoaded && objectData && objectId === objectData.object_id ? (
        <Content className="object__content">
          <Title level={3}>{objectData.name}</Title>
          <Space
            direction={isMobile() ? "vertical" : "horizontal"}
            size="small"
          >
            {currentRole === RoleId.ADMIN && (
              <EditableObjectDialog object={objectData} />
            )}
            {currentRole === RoleId.ADMIN && (
              <DeleteObjectDialog
                onDelete={handleDelete}
                name={objectData.name}
              />
            )}
          </Space>
          <div className="object__overview">
            <Card className="object__card">
              <p>Наименование: {objectData.name}</p>
              <p>
                Адрес: {objectData.address}
                {hasCoordinates && (
                  <>
                    <Text type="secondary">
                      {" ("} {objectData.lng}, {objectData.ltd}
                      {" )"}
                    </Text>
                    <MapViewer
                      coordinates={{
                        lat: objectData.ltd,
                        lng: objectData.lng,
                        title: objectData.name,
                      }}
                      buttonType="icon"
                      buttonText="Посмотреть на карте"
                      modalTitle={`Объект: ${objectData.name}`}
                    />
                  </>
                )}
              </p>
              <p>Описание: {objectData.description}</p>
              <p>
                Город:{" "}
                {objectData.city ? citiesMap[objectData.city]?.name : "—"}
              </p>
              <p>Менеджер: {usersMap[objectData.manager]?.name}</p>
              <p>
                Дата начала действия договора:{" "}
                {objectData.contract_start_date
                  ? dayjs(objectData.contract_start_date).format(dateFormat)
                  : "—"}
              </p>
              <p>
                Дата окончания действия договора:{" "}
                {objectData.contract_end_date
                  ? dayjs(objectData.contract_end_date).format(dateFormat)
                  : "—"}
              </p>
              <p>Номер заказа: {objectData.order_number || "—"}</p>
              <p>
                День закрывающих КС: {objectData.monthly_ks_closing_date ?? "—"}
              </p>
              <p>
                Статус:{" "}
                {currentRole === RoleId.ADMIN ? (
                  <Select
                    value={objectData.status}
                    options={statusOptions}
                    onChange={handleStatusChange}
                    loading={updateObjectMutation.isPending}
                    disabled={updateObjectMutation.isPending}
                  />
                ) : (
                  objectStatusesMap[objectData.status]?.name
                )}
              </p>
            </Card>
            {objectData.object_id && (
              <ObjectPlaces objectId={objectData.object_id} />
            )}
          </div>
          {objectData.object_id && (
            <Projects object_id={objectData.object_id} />
          )}
        </Content>
      ) : (
        <Spin spinning={isPending || isFetching} />
      )}
    </>
  );
};

export { ObjectPage as Object };
